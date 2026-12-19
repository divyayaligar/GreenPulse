import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { pool } from './config/db.js';
import { requireAuth, requireAdmin } from './middleware/auth.js';
import { importStateCsvIfEmpty } from './services/importCsv.js';
import { FACTORS } from './config/emissionFactors.js';

dotenv.config();
const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());

const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const validate = (req,res,next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg, errors: errors.array() });
  next();
};
const sign = user => jwt.sign({ id:user.id, name:user.name, email:user.email, role:user.role }, process.env.JWT_SECRET, { expiresIn:'8h' });

app.get('/api/health', (req,res) => res.json({ ok:true, name:'GreenPulse API' }));

// Authentication
app.post('/api/auth/register',
  body('name').trim().isLength({min:2,max:100}),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({min:8}),
  validate, asyncRoute(async (req,res) => {
    const { name,email,password,college } = req.body;
    const [existing] = await pool.query('SELECT id FROM users WHERE email=?',[email]);
    if (existing.length) return res.status(409).json({message:'An account with this email already exists.'});
    const hash = await bcrypt.hash(password,12);
    const [result] = await pool.query(
      'INSERT INTO users (name,email,password_hash,college) VALUES (?,?,?,?)',
      [name,email,hash,college || null]
    );
    const user = {id:result.insertId,name,email,role:'user'};
    res.status(201).json({token:sign(user),user});
  })
);

app.post('/api/auth/login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(), validate,
  asyncRoute(async (req,res) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE email=?',[req.body.email]);
    if (!rows.length || !(await bcrypt.compare(req.body.password,rows[0].password_hash)))
      return res.status(401).json({message:'Email or password is incorrect.'});
    const u=rows[0], user={id:u.id,name:u.name,email:u.email,role:u.role,college:u.college};
    res.json({token:sign(user),user});
  })
);
app.get('/api/auth/me',requireAuth,(req,res)=>res.json({user:req.user}));

// Public state explorer: all values originate in the supplied CSV.
app.get('/api/states',asyncRoute(async(req,res)=>{
  const [rows]=await pool.query('SELECT DISTINCT state_name FROM state_emissions ORDER BY state_name');
  res.json(rows.map(r=>r.state_name));
}));
app.get('/api/states/years',asyncRoute(async(req,res)=>{
  const [rows]=await pool.query('SELECT DISTINCT year FROM state_emissions ORDER BY year');
  res.json(rows.map(r=>r.year));
}));
app.get('/api/states/compare',asyncRoute(async(req,res)=>{
  const names=(req.query.names||'').split(',').map(s=>s.trim()).filter(Boolean).slice(0,3);
  if(names.length<2) return res.status(400).json({message:'Select at least two states.'});
  const [rows]=await pool.query(
    `SELECT state_name,year,carbon_emissions_mtco2,gdp_billion_inr,urbanization_percent,energy_use_twh
     FROM state_emissions WHERE state_name IN (?) ORDER BY state_name,year`,[names]);
  res.json(rows);
}));
app.get('/api/states/map',asyncRoute(async(req,res)=>{
  const year=Number(req.query.year);if(!Number.isInteger(year))return res.status(400).json({message:'Choose a valid dataset year.'});
  const [rows]=await pool.query('SELECT state_name,year,carbon_emissions_mtco2 FROM state_emissions WHERE year=? ORDER BY state_name',[year]);res.json(rows);
}));
app.get('/api/states/:state',asyncRoute(async(req,res)=>{
  const [rows]=await pool.query(
    `SELECT state_name,year,carbon_emissions_mtco2,gdp_billion_inr,urbanization_percent,energy_use_twh
     FROM state_emissions WHERE state_name=? ORDER BY year`,[req.params.state]);
  if(!rows.length) return res.status(404).json({message:'State not found in dataset.'});
  res.json(rows);
}));

// Personal footprint calculator: monthly household estimates using illustrative factors.
app.post('/api/footprint/calculate',requireAuth,[
  body('electricityKwh').isFloat({min:0,max:100000}),body('renewablePercent').isFloat({min:0,max:100}),
  body('lpgCylinders').isFloat({min:0,max:30}),body('carKm').isFloat({min:0,max:10000}),body('bikeKm').isFloat({min:0,max:10000}),
  body('busKm').isFloat({min:0,max:10000}),body('trainKm').isFloat({min:0,max:10000}),
  body('domesticFlights').isFloat({min:0,max:100}),body('internationalFlights').isFloat({min:0,max:100}),
  body('diet').isIn(['plant','mixed','highMeat']),body('meatMeals').isFloat({min:0,max:21}),
  body('wasteKg').isFloat({min:0,max:500}),body('recyclingPercent').isFloat({min:0,max:100}),body('clothingItems').isFloat({min:0,max:100})
],validate,(req,res)=>{
  const v=Object.fromEntries(Object.entries(req.body).map(([k,x])=>[k,Number(x)]));
  const electricityKg=v.electricityKwh*FACTORS.electricityKgPerKwh*(1-v.renewablePercent/100);
  const cookingKg=v.lpgCylinders*42.5;
  const personalTransportKg=v.carKm*FACTORS.transportKgPerKm.car+v.bikeKm*FACTORS.transportKgPerKm.motorcycle;
  const publicTransportKg=v.busKm*FACTORS.transportKgPerKm.bus+v.trainKm*FACTORS.transportKgPerKm.metro;
  const airTravelKg=(v.domesticFlights*250+v.internationalFlights*1100)/12;
  const dietBase={plant:1.5,mixed:2.3,highMeat:3.2}[req.body.diet];
  const foodKg=dietBase*30+v.meatMeals*0.45*4.33;
  const wasteKg=v.wasteKg*4.33*0.55*(1-v.recyclingPercent/100);
  const shoppingKg=v.clothingItems*15;
  const breakdown={
    'Electricity':Number(electricityKg.toFixed(2)),'Cooking fuel':Number(cookingKg.toFixed(2)),
    'Personal transport':Number(personalTransportKg.toFixed(2)),'Public transport':Number(publicTransportKg.toFixed(2)),
    'Air travel':Number(airTravelKg.toFixed(2)),'Food':Number(foodKg.toFixed(2)),
    'Waste':Number(wasteKg.toFixed(2)),'Shopping':Number(shoppingKg.toFixed(2))
  };
  const transportKg=personalTransportKg+publicTransportKg+airTravelKg;
  const otherKg=cookingKg+foodKg+wasteKg+shoppingKg;
  const totalKg=Object.values(breakdown).reduce((a,b)=>a+b,0);
  const largestCategory=Object.entries(breakdown).sort((a,b)=>b[1]-a[1])[0][0];
  const suggestions={
    'Electricity':['Use efficient appliances and switch off unused devices.','Review your monthly electricity use and choose renewable supply where available.'],
    'Cooking fuel':['Use a covered pan and maintain cooking appliances for efficient fuel use.'],
    'Personal transport':['Combine errands and choose walking, cycling or shared rides for suitable trips.'],
    'Public transport':['Continue using shared transport and plan trips to avoid extra journeys.'],
    'Air travel':['Consider rail or virtual meetings when practical; combine trips where possible.'],
    'Food':['Plan meals to reduce food waste and include more plant-based meals.'],
    'Waste':['Separate recyclable waste and compost suitable organic waste.'],
    'Shopping':['Repair, reuse, borrow or choose durable items before buying new clothing.']
  }[largestCategory];
  res.json({transportKg:Number(transportKg.toFixed(2)),electricityKg:Number(electricityKg.toFixed(2)),otherKg:Number(otherKg.toFixed(2)),totalKg:Number(totalKg.toFixed(2)),breakdown,largestCategory,suggestions,note:'Monthly educational estimate. Factors are illustrative placeholders and vary by region, supplier, product and methodology; not an official inventory.'});
});
app.post('/api/footprint/log',requireAuth,[
  body('logDate').isISO8601(),body('transportKg').isFloat({min:0}),body('electricityKg').isFloat({min:0}),
  body('otherKg').optional().isFloat({min:0}),body('categoryBreakdown').optional().isObject(),body('notes').optional().isLength({max:255})
],validate,asyncRoute(async(req,res)=>{
  const {logDate,transportKg,electricityKg,notes}=req.body;const otherKg=Number(req.body.otherKg||0);
  const total=Number(transportKg)+Number(electricityKg)+otherKg;
  const [r]=await pool.query(
    'INSERT INTO footprint_logs (user_id,log_date,transport_kg,electricity_kg,other_kg,total_kg,notes,category_breakdown) VALUES (?,?,?,?,?,?,?,?)',
    [req.user.id,logDate,transportKg,electricityKg,otherKg,total,notes||null,req.body.categoryBreakdown?JSON.stringify(req.body.categoryBreakdown):null]);
  res.status(201).json({id:r.insertId,totalKg:total});
}));
app.get('/api/footprint/logs',requireAuth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.query(
    `SELECT id,DATE_FORMAT(log_date,'%Y-%m-%d') AS log_date,transport_kg,electricity_kg,other_kg,total_kg,notes,category_breakdown
     FROM footprint_logs WHERE user_id=? ORDER BY log_date DESC LIMIT 90`,[req.user.id]);
  res.json(rows);
}));
app.get('/api/footprint/summary',requireAuth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.query(
    `SELECT DATE_FORMAT(log_date,'%Y-%m') AS month, SUM(total_kg) AS total_kg,
     SUM(transport_kg) AS transport_kg, SUM(electricity_kg) AS electricity_kg
     FROM footprint_logs WHERE user_id=? GROUP BY month ORDER BY month`,[req.user.id]);
  res.json(rows);
}));

// Goals
app.post('/api/goals',requireAuth,[
  body('monthKey').matches(/^\d{4}-\d{2}$/),
  body('targetKg').isFloat({min:0.01})
],validate,asyncRoute(async(req,res)=>{
  const {monthKey,targetKg}=req.body;
  await pool.query(
    `INSERT INTO carbon_goals (user_id,month_key,target_kg) VALUES (?,?,?)
     ON DUPLICATE KEY UPDATE target_kg=VALUES(target_kg)`,
    [req.user.id,monthKey,targetKg]);
  res.json({message:'Monthly target saved.'});
}));
app.get('/api/goals',requireAuth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.query('SELECT month_key,target_kg,baseline_kg FROM carbon_goals WHERE user_id=? ORDER BY month_key DESC',[req.user.id]);
  res.json(rows);
}));

// What-if simulator
app.post('/api/simulator',requireAuth,[
  body('baselineKg').isFloat({min:0}),
  body('transportReductionPercent').optional().isFloat({min:0,max:100}),
  body('electricityReductionPercent').optional().isFloat({min:0,max:100})
],validate,(req,res)=>{
  const b=Number(req.body.baselineKg), tr=Number(req.body.transportReductionPercent||0), er=Number(req.body.electricityReductionPercent||0);
  const transportPart=b*0.5, electricityPart=b*0.5; // simplified split when category detail is unavailable
  const saved=transportPart*tr/100+electricityPart*er/100;
  res.json({baselineKg:b,estimatedSavedKg:saved,estimatedNewKg:Math.max(0,b-saved),
    assumption:'When no category split is supplied, the simulator uses an illustrative 50/50 split. Enter category-specific values in a future refinement.'});
});

// Personalized tips
app.get('/api/tips',requireAuth,asyncRoute(async(req,res)=>{
  const [[r]]=await pool.query(
    `SELECT COALESCE(SUM(transport_kg),0) t, COALESCE(SUM(electricity_kg),0) e
     FROM footprint_logs WHERE user_id=? AND log_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`,[req.user.id]);
  const tips = r.t >= r.e
    ? ['Try public transport, cycling or walking for suitable journeys.','Combine errands to reduce repeated trips.','Consider carpooling when practical.']
    : ['Switch off unused lights and appliances.','Track high-consumption appliances.','Explore renewable electricity options where available.'];
  res.json({largestCategory:r.t>=r.e?'transport':'electricity',transportKg:r.t,electricityKg:r.e,tips});
}));

// Quiz
app.get('/api/quiz',requireAuth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.query('SELECT id,question,option_a,option_b,option_c,option_d FROM quiz_questions WHERE active=1 ORDER BY RAND() LIMIT 10');
  res.json(rows);
}));
app.post('/api/quiz/submit',requireAuth,body('answers').isArray(),validate,asyncRoute(async(req,res)=>{
  const answers=req.body.answers;
  const ids=answers.map(a=>Number(a.questionId)).filter(Number.isInteger);
  if(!ids.length) return res.status(400).json({message:'No answers submitted.'});
  const [questions]=await pool.query('SELECT id,question,option_a,option_b,option_c,option_d,correct_option,explanation FROM quiz_questions WHERE id IN (?) AND active=1',[ids]);
  const answerMap=new Map(answers.map(a=>[Number(a.questionId),String(a.option).toUpperCase()]));
  const score=questions.filter(q=>answerMap.get(q.id)===q.correct_option).length;
  const points=score*10;
  await pool.query('INSERT INTO quiz_attempts (user_id,score,total_questions,points_awarded) VALUES (?,?,?,?)',[req.user.id,score,questions.length,points]);
  await pool.query('UPDATE users SET points=points+? WHERE id=?',[points,req.user.id]);
  const review=questions.map(q=>({id:q.id,question:q.question,selected:answerMap.get(q.id)||null,correctOption:q.correct_option,explanation:q.explanation}));
  res.json({score,total:questions.length,pointsAwarded:points,review});
}));

// Leaderboard, challenges, pledges, virtual garden
app.get('/api/leaderboard',requireAuth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.query('SELECT name,college,points FROM users ORDER BY points DESC, name ASC LIMIT 20');
  res.json(rows);
}));
app.get('/api/challenges',requireAuth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.query(
    `SELECT c.id,c.title,c.description,c.points,
     EXISTS(SELECT 1 FROM user_challenges uc WHERE uc.challenge_id=c.id AND uc.user_id=?) completed
     FROM challenges c WHERE c.active=1 ORDER BY c.id`,[req.user.id]);
  res.json(rows);
}));
app.post('/api/challenges/:id/complete',requireAuth,asyncRoute(async(req,res)=>{
  const [[challenge]]=await pool.query('SELECT id,points FROM challenges WHERE id=? AND active=1',[req.params.id]);
  if(!challenge) return res.status(404).json({message:'Challenge not found.'});
  try {
    await pool.query('INSERT INTO user_challenges (user_id,challenge_id) VALUES (?,?)',[req.user.id,challenge.id]);
    await pool.query('UPDATE users SET points=points+? WHERE id=?',[challenge.points,req.user.id]);
    res.json({message:'Challenge completed. Points added!',pointsAwarded:challenge.points});
  } catch(e) {
    if(e.code==='ER_DUP_ENTRY') return res.status(409).json({message:'You have already completed this challenge.'});
    throw e;
  }
}));
app.post('/api/pledges',requireAuth,body('pledgeText').trim().isLength({min:5,max:255}),validate,asyncRoute(async(req,res)=>{
  await pool.query('INSERT INTO pledges (user_id,pledge_text) VALUES (?,?)',[req.user.id,req.body.pledgeText]);
  res.status(201).json({message:'Your pledge has been added.'});
}));
app.get('/api/pledges/summary',requireAuth,asyncRoute(async(req,res)=>{
  const [[r]]=await pool.query('SELECT COUNT(*) total FROM pledges');
  const [[mine]]=await pool.query('SELECT COUNT(*) total FROM pledges WHERE user_id=?',[req.user.id]);
  res.json({communityPledges:r.total,myPledges:mine.total});
}));
app.get('/api/garden',requireAuth,asyncRoute(async(req,res)=>{
  const [[r]]=await pool.query(
    `SELECT (SELECT COUNT(*) FROM user_challenges WHERE user_id=?) +
            (SELECT COUNT(*) FROM quiz_attempts WHERE user_id=?) AS growth`,
    [req.user.id,req.user.id]);
  res.json({growth:Number(r.growth),stage:Math.min(5,Math.floor(Number(r.growth)/2)+1)});
}));

// Tree equivalent: illustrative annual uptake assumption only, not a verified offset.
app.get('/api/offset',requireAuth,asyncRoute(async(req,res)=>{
  const kg=Number(req.query.kg||0);
  if(!Number.isFinite(kg)||kg<0) return res.status(400).json({message:'Enter a valid non-negative CO2 amount.'});
  res.json({co2Kg:kg,treesForOneYear:kg/FACTORS.treeAbsorptionKgPerYear,
    assumption:`Illustrative assumption: ${FACTORS.treeAbsorptionKgPerYear} kg CO2 per tree per year. Actual uptake varies widely; this is not an offset claim.`});
}));

// Admin APIs
app.get('/api/admin/overview',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const [[u]]=await pool.query('SELECT COUNT(*) total FROM users');
  const [[s]]=await pool.query('SELECT COUNT(*) total FROM state_emissions');
  const [[q]]=await pool.query('SELECT COUNT(*) total FROM quiz_questions');
  const [[p]]=await pool.query('SELECT COUNT(*) total FROM pledges');
  res.json({users:u.total,stateRecords:s.total,quizQuestions:q.total,pledges:p.total});
}));
app.post('/api/admin/quiz',requireAuth,requireAdmin,[
  body('question').trim().notEmpty(),
  body('options').isArray({min:4,max:4}),
  body('correctOption').isIn(['A','B','C','D'])
],validate,asyncRoute(async(req,res)=>{
  const {question,options,correctOption,explanation}=req.body;
  const [r]=await pool.query(
    `INSERT INTO quiz_questions (question,option_a,option_b,option_c,option_d,correct_option,explanation)
     VALUES (?,?,?,?,?,?,?)`,
    [question,...options,correctOption,explanation||null]);
  res.status(201).json({id:r.insertId});
}));
app.post('/api/admin/challenges',requireAuth,requireAdmin,[
  body('title').trim().notEmpty(),body('description').trim().notEmpty(),body('points').isInt({min:1,max:1000})
],validate,asyncRoute(async(req,res)=>{
  const [r]=await pool.query('INSERT INTO challenges (title,description,points) VALUES (?,?,?)',[req.body.title,req.body.description,req.body.points]);
  res.status(201).json({id:r.insertId});
}));

app.use((err,req,res,next)=>{
  console.error(err);
  res.status(500).json({message:'Server error. Check backend terminal and database connection.'});
});

async function ensureFeatureData(){
  try{await pool.query('ALTER TABLE footprint_logs ADD COLUMN category_breakdown JSON NULL')}catch(e){if(e.code!=='ER_DUP_FIELDNAME')throw e}
  const quiz=[
    ['Which everyday action can reduce standby electricity use?','Leave chargers plugged in','Switch devices off at the socket when safe','Keep every device on','Increase screen brightness','B','Switching off unused devices can reduce standby consumption.'],
    ['What does CO₂e represent?','Only carbon monoxide','A unit comparing greenhouse gases by warming impact','A measure of rainfall','A type of renewable energy','B','CO₂-equivalent expresses different greenhouse gases on a common warming-impact scale.'],
    ['Which transport choice usually has lower per-person emissions for a busy route?','One person in a car','A mostly full bus','A solo taxi','A long solo car trip','B','Shared transport spreads vehicle emissions across passengers.'],
    ['What is composting mainly used for?','Turning suitable organic waste into useful soil material','Making plastic recyclable','Increasing landfill waste','Cleaning vehicle exhaust','A','Composting processes organic material and can reduce the amount sent to landfill.'],
    ['Which household habit helps reduce food-related emissions?','Buy more than needed','Throw leftovers away','Plan meals and use food before it spoils','Keep the refrigerator door open','C','Meal planning and using food in time reduces avoidable food waste.'],
    ['Which source generates electricity without burning fossil fuels during operation?','Coal power','Solar photovoltaic panels','Diesel generator','Petrol engine','B','Solar panels generate electricity from sunlight without combustion during operation.'],
    ['What is the best first step before recycling household waste?','Mix all waste together','Separate waste by material type','Burn the waste','Put batteries in food waste','B','Segregation helps route materials to suitable recycling or disposal streams.'],
    ['Which purchase habit can reduce material demand?','Replace items frequently','Choose durable products and repair them','Buy duplicate items','Discard working devices','B','Durable products and repair extend product life and reduce demand for new materials.'],
    ['Why are trees important in the carbon cycle?','They absorb carbon dioxide as they grow','They create fossil fuels quickly','They remove all air pollution','They stop all extreme weather','A','Trees take in carbon dioxide during photosynthesis and store carbon in biomass.'],
    ['Which statement about renewable energy is accurate?','It comes only from coal','It includes solar and wind energy','It always produces zero lifecycle emissions','It cannot supply electricity','B','Solar and wind are renewable energy sources, though their full lifecycle impacts are not zero.'],
    ['What is a carbon footprint?','The physical size of a shoe','The greenhouse-gas emissions linked to an activity or person','The amount of oxygen in a room','The weight of household waste only','B','A carbon footprint estimates greenhouse-gas emissions associated with an activity, person or organization.'],
    ['Which action can help conserve water at home?','Fix leaking taps','Leave taps running','Wash a single item in a full machine','Water outdoor areas at midday in hot weather','A','Repairing leaks prevents avoidable water loss.']
  ];
  for(const q of quiz){const [rows]=await pool.query('SELECT id FROM quiz_questions WHERE question=? LIMIT 1',[q[0]]);if(!rows.length)await pool.query('INSERT INTO quiz_questions (question,option_a,option_b,option_c,option_d,correct_option,explanation) VALUES (?,?,?,?,?,?,?)',q)}
  const missions=[
    ['Plastic-free day','Avoid single-use plastic for one day. Carry a reusable bottle or bag where practical.',15],
    ['Water-wise routine','Check for dripping taps and avoid letting water run while brushing.',10],
    ['Food-waste check','Plan meals, store food properly and use leftovers safely this week.',15],
    ['Waste segregation','Separate dry recyclables, wet organic waste and household hazardous waste.',15],
    ['Plant care','Care for an existing plant or native tree and learn what it needs to thrive.',10],
    ['Repair before replace','Repair, reuse or borrow one item instead of buying a replacement.',15],
    ['Low-carbon commute','Choose walking, cycling, carpooling or public transport for one suitable trip.',20],
    ['Energy saver','Switch off unused lights and devices and check one energy-saving habit.',10]
  ];
  for(const c of missions){const [rows]=await pool.query('SELECT id FROM challenges WHERE title=? LIMIT 1',[c[0]]);if(!rows.length)await pool.query('INSERT INTO challenges (title,description,points) VALUES (?,?,?)',c)}
}

const port=Number(process.env.PORT||5000);
try {
  await pool.query('SELECT 1');
  await importStateCsvIfEmpty();
  await ensureFeatureData();
  app.listen(port,()=>console.log(`GreenPulse API running at http://localhost:${port}`));
} catch(e) {
  console.error('Could not start backend. Check MySQL, .env and database/schema.sql.',e.message);
  process.exit(1);
}
