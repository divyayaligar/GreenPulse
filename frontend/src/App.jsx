import React,{useEffect,useMemo,useState,useRef} from 'react';
import {Routes,Route,Link,useNavigate,useLocation,Navigate} from 'react-router-dom';
import {Line,Bar,Doughnut} from 'react-chartjs-2';
import {Chart as ChartJS,CategoryScale,LinearScale,PointElement,LineElement,BarElement,ArcElement,Tooltip,Legend,Filler} from 'chart.js';
import {Leaf,Menu,LogOut,MapPinned,Calculator,SlidersHorizontal,Trophy,TreePine,Target,ShieldCheck,Globe2,Lightbulb,CheckCircle2,Lock,ArrowRight,Activity} from 'lucide-react';
import api from './api';
ChartJS.register(CategoryScale,LinearScale,PointElement,LineElement,BarElement,ArcElement,Tooltip,Legend,Filler);

const money = n => Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
function useAuth(){const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('greenpulse_user'))}catch{return null}});return {user,setUser};}
function Protected({user,children,admin=false}){if(!user)return <Navigate to="/login" replace/>;if(admin&&user.role!=='admin')return <Navigate to="/dashboard" replace/>;return children;}
function Shell({user,onLogout,children}) {
 const [open,setOpen]=useState(false);
 const links=[['/dashboard','Dashboard',Activity],['/states','India Explorer',MapPinned],['/compare','State Battle',Globe2],['/footprint','My Footprint',Calculator],['/simulator','What-if Lab',SlidersHorizontal],['/garden','Green Garden',TreePine],['/challenges','Eco Missions',Target],['/quiz','Quiz Arena',Trophy],['/leaderboard','Leaderboard',Trophy],['/impact','Green Impact',Leaf]];
 if(user?.role==='admin')links.push(['/admin','Admin Panel',ShieldCheck]);
 return <div className="app-shell"><aside className={open?'sidebar open':'sidebar'}><Link className="brand" to="/"><span className="brand-icon"><Leaf/></span><span>green<span className="brand-light">pulse</span><small>CARBON INTELLIGENCE</small></span></Link><div className="nav-label">WORKSPACE</div>{links.map(([to,label,Icon])=><Link onClick={()=>setOpen(false)} className="nav-link" to={to} key={to}><Icon size={18}/>{label}</Link>)}<div className="sidebar-bottom"><div className="user-mini"><div className="avatar">{user?.name?.[0]?.toUpperCase()}</div><div><b>{user?.name}</b><small>{user?.role==='admin'?'Administrator':'Green member'}</small></div></div><button className="logout" onClick={onLogout}><LogOut size={16}/> Sign out</button></div></aside><main className="main-area"><header className="topbar"><button className="menu-btn" onClick={()=>setOpen(!open)}><Menu/></button><div><span className="eyebrow">INDIA • SUSTAINABILITY TRACKER</span><b>Small steps. Measurable impact.</b></div><div className="top-user"><span className="online-dot"/> {user?.name}</div></header><div className="page-wrap">{children}</div></main></div>
}
function PublicHome(){return <div className="landing"><nav className="landing-nav"><Link className="brand" to="/"><span className="brand-icon"><Leaf/></span><span>greenpulse<small>CARBON INTELLIGENCE</small></span></Link><div><Link className="nav-text" to="/states">Explore India</Link><Link className="btn btn-outline" to="/login">Log in</Link><Link className="btn btn-primary" to="/register">Get started <ArrowRight size={16}/></Link></div></nav><section className="hero"><div className="hero-copy"><span className="pill"><Leaf size={14}/> A GREENER WAY FORWARD</span><h1>Understand your impact.<br/><em>Change your footprint.</em></h1><p>Explore India's state-level carbon trends, understand your everyday footprint and turn small actions into a greener habit.</p><div className="hero-actions"><Link className="btn btn-primary btn-large" to="/register">Start your journey <ArrowRight size={17}/></Link><Link className="btn btn-ghost btn-large" to="/states">Explore state data</Link></div><div className="hero-proof"><span><CheckCircle2/> CSV-backed state data</span><span><CheckCircle2/> Personal progress tracker</span></div></div><div className="hero-art"><div className="sun-orb"/><div className="hero-leaf leaf-one">✦</div><div className="hero-stat"><span>YOUR NEXT STEP</span><b>Make it greener.</b><small>One action at a time</small></div><div className="hero-plant">🌿</div><div className="floating-chip"><Activity size={16}/> Track your progress</div></div></section><section className="landing-stats"><div><b>State insights</b><span>Historical trends across the supplied dataset</span></div><div><b>Personal footprint</b><span>Transport and electricity estimates</span></div><div><b>Green challenges</b><span>Learn, act and grow your virtual garden</span></div></section><footer>GreenPulse · Educational sustainability project · Estimates are not official emissions inventories.</footer></div>}
function AuthPage({mode,onAuth}){const nav=useNavigate(),[form,setForm]=useState({name:'',email:'',password:'',college:''}),[error,setError]=useState(''),[busy,setBusy]=useState(false);const update=e=>setForm({...form,[e.target.name]:e.target.value});async function submit(e){e.preventDefault();setError('');setBusy(true);try{const {data}=await api.post(`/auth/${mode}`,form);onAuth(data);nav('/dashboard')}catch(e){setError(e.response?.data?.message||'Could not connect to server. Is the backend running?')}finally{setBusy(false)}}return <div className="auth-page"><Link className="brand auth-brand" to="/"><span className="brand-icon"><Leaf/></span><span>greenpulse<small>CARBON INTELLIGENCE</small></span></Link><div className="auth-card"><span className="pill"><Leaf size={14}/> YOUR GREENER JOURNEY</span><h2>{mode==='login'?'Welcome back':'Create your account'}</h2><p>{mode==='login'?'Sign in to access your personal footprint and progress.':'Join GreenPulse and start tracking your environmental impact.'}</p><form onSubmit={submit}>{mode==='register'&&<><label>Full name</label><input id="name" name="name" value={form.name} onChange={update} required minLength="2" placeholder="Your name"/><label>College (optional)</label><input name="college" value={form.college} onChange={update} placeholder="Your college"/></>}<label>Email address</label><input id="email" name="email" type="email" value={form.email} onChange={update} required placeholder="you@example.com"/><label>Password</label><input id="password" name="password" type="password" value={form.password} onChange={update} required minLength="8" placeholder="At least 8 characters"/>{error&&<div className="error-msg" role="alert">{error}</div>}<button id={mode==='login'?'login-btn':'register-btn'} className="btn btn-primary full" disabled={busy}>{busy?'Please wait…':mode==='login'?'Log in':'Create account'}</button></form><div className="auth-switch">{mode==='login'?"New to GreenPulse?":"Already registered?"} <Link to={mode==='login'?'/register':'/login'}>{mode==='login'?'Create an account':'Log in'}</Link></div><div className="secure-note"><Lock size={14}/> Personal tools are available after login.</div></div></div>}
function PageHead({eyebrow,title,desc,children}){return <div className="page-head"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{desc}</p></div>{children}</div>}
function Stat({label,value,sub,icon:Icon}){return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={18}/></span></div><b>{value}</b><small>{sub}</small></div>}
function Dashboard(){const [logs,setLogs]=useState([]),[tips,setTips]=useState(null),[garden,setGarden]=useState({growth:0,stage:1}),[pledge,setPledge]=useState(null),[err,setErr]=useState('');useEffect(()=>{Promise.all([api.get('/footprint/logs'),api.get('/tips'),api.get('/garden'),api.get('/pledges/summary')]).then(([l,t,g,p])=>{setLogs(l.data);setTips(t.data);setGarden(g.data);setPledge(p.data)}).catch(e=>setErr(e.response?.data?.message||'Unable to load dashboard'))},[]);const total=logs.reduce((s,l)=>s+Number(l.total_kg),0);return <><PageHead eyebrow="YOUR OVERVIEW" title="Your green dashboard" desc="A clear view of your activity, progress and next best action."/><div className="stat-grid"><Stat label="Logged footprint" value={`${money(total)} kg`} sub="Total of your saved entries" icon={Activity}/><Stat label="Activity entries" value={logs.length} sub="Your carbon diary" icon={Calculator}/><Stat label="Garden growth" value={`Stage ${garden.stage}`} sub={`${garden.growth} activities completed`} icon={TreePine}/><Stat label="Community pledges" value={pledge?.communityPledges??'—'} sub="Green commitments made" icon={Leaf}/></div>{err&&<div className="error-msg">{err}</div>}<div className="content-grid"><section className="panel"><div className="panel-head"><div><span className="eyebrow">YOUR RECENT ACTIVITY</span><h3>Carbon diary</h3></div><Link to="/footprint" className="text-link">Add entry →</Link></div>{logs.length?<div className="table-wrap"><table><thead><tr><th>Date</th><th>Transport</th><th>Electricity</th><th>Total</th></tr></thead><tbody>{logs.slice(0,5).map(l=><tr key={l.id}><td>{l.log_date}</td><td>{money(l.transport_kg)} kg</td><td>{money(l.electricity_kg)} kg</td><td><b>{money(l.total_kg)} kg</b></td></tr>)}</tbody></table></div>:<div className="empty"><span>🌱</span><b>Your diary starts here</b><p>Calculate and save your first footprint entry.</p><Link to="/footprint" className="btn btn-primary">Calculate footprint</Link></div>}</section><section className="panel advisor-panel"><div className="panel-head"><div><span className="eyebrow">SMART GREEN ADVISOR</span><h3>Your next best step</h3></div><Lightbulb color="#5c9b68"/></div>{tips?<><div className="tip-category">{tips.largestCategory==='transport'?'🚲 TRANSPORT':'⚡ ELECTRICITY'} IS YOUR LARGER LOGGED CATEGORY</div>{tips.tips.map((t,i)=><div className="tip-row" key={i}><CheckCircle2 size={17}/>{t}</div>)}</>:<p className="muted">Log your activities to receive personalized suggestions.</p>}<Link to="/simulator" className="text-link">Try the What-if Lab →</Link></section></div></>}

function States(){
 const [states,setStates]=useState([]),[selected,setSelected]=useState(''),[rows,setRows]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[years,setYears]=useState([]),[year,setYear]=useState('');

 useEffect(()=>{
  Promise.all([api.get('/states'),api.get('/states/years')])
   .then(([a,b])=>{
    setStates(a.data);
    setYears(b.data);
    if(a.data[0])setSelected(a.data[0]);
    if(b.data.length)setYear(String(b.data[b.data.length-1]));
   })
   .catch(e=>setError(e.message));
 },[]);

 useEffect(()=>{
  if(!selected)return;
  setLoading(true);
  api.get(`/states/${encodeURIComponent(selected)}`)
   .then(r=>setRows(r.data))
   .catch(e=>setError(e.response?.data?.message||e.message))
   .finally(()=>setLoading(false));
 },[selected]);

 const latest=rows.find(r=>String(r.year)===year)||rows.at(-1);

 const line={
  labels:rows.map(r=>r.year),
  datasets:[{
   label:'CO₂ emissions (MtCO₂)',
   data:rows.map(r=>r.carbon_emissions_mtco2),
   borderColor:'#25865b',
   backgroundColor:'rgba(37,134,91,.12)',
   fill:true,
   tension:.35,
   pointRadius:3
  }]
 };

 return <>
  <PageHead
   eyebrow="INDIA EXPLORER"
   title="Explore state emissions"
   desc="Explore historical emissions and compare state-level data from the supplied CSV."
  />

  <div className="filter-row">
   <label htmlFor="state-select">Choose a state</label>
   <select
    id="state-select"
    value={selected}
    onChange={e=>setSelected(e.target.value)}
   >
    {states.map(st=><option key={st} value={st}>{st}</option>)}
   </select>
  </div>

  <div className="panel map-panel">
   <div className="panel-head">
    <div>
     <span className="eyebrow">INTERACTIVE INDIA MAP</span>
     <h3>State emissions heat map</h3>
     <p className="muted">
      Select a year, then choose a state on the map or from the list.
      Boundary data: GeoJSON from the geohacker/india repository.
     </p>
    </div>

    <div className="year-filter">
     <label htmlFor="map-year">Dataset year</label>
     <select
      id="map-year"
      value={year}
      onChange={e=>setYear(e.target.value)}
     >
      {years.map(y=><option key={y} value={y}>{y}</option>)}
     </select>
    </div>
   </div>

   <IndiaStateMap
    states={states}
    year={year}
    selected={selected}
    onSelect={setSelected}
   />
  </div>

  {loading&&<p className="muted">Loading state data…</p>}
  {error&&<div className="error-msg">{error}</div>}

  {latest&&<>
   <div className="stat-grid three">
    <Stat label="Recorded emissions" value={`${money(latest.carbon_emissions_mtco2)} Mt`} sub={`Dataset year ${latest.year}`} icon={Activity}/>
    <Stat label="Energy use" value={`${money(latest.energy_use_twh)} TWh`} sub="Selected dataset year" icon={Lightbulb}/>
    <Stat label="Urbanization" value={`${money(latest.urbanization_percent)}%`} sub="Selected dataset year" icon={Globe2}/>
   </div>

   <div className="panel chart-panel">
    <div className="panel-head">
     <div>
      <span className="eyebrow">HISTORICAL TREND</span>
      <h3>{selected} · Carbon emissions</h3>
     </div>
     <span className="source-tag">CSV DATA</span>
    </div>

    <div className="chart-box">
     <Line
      data={line}
      options={{
       responsive:true,
       maintainAspectRatio:false,
       plugins:{legend:{display:false}}
      }}
     />
    </div>
   </div>

   <div className="stat-grid three">
    <Stat label="GDP" value={`${money(latest.gdp_billion_inr)} B INR`} sub="Selected dataset year" icon={Activity}/>
    <Stat label="Recorded year" value={latest.year} sub="Selected year" icon={Target}/>
    <Stat label="Records" value={rows.length} sub="Historical observations" icon={MapPinned}/>
   </div>
  </>}
 </>;
}




function IndiaStateMap({ states, year, selected, onSelect }) {
  const mapRef = useRef(null);
  const [svgContent, setSvgContent] = useState('');

  useEffect(() => {
    fetch('/india.svg')
      .then((response) => {
        if (!response.ok) throw new Error('Map could not be loaded');
        return response.text();
      })
      .then((svg) => {
        // Fix the old Illustrator SVG namespace declarations
        svg = svg.replace(/<!DOCTYPE[^>]*\[[\s\S]*?\]>/i, '');
        svg = svg.replace(/<!DOCTYPE[^>]*>/i, '');
        svg = svg.replace(/xmlns="&ns_svg;"/g, 'xmlns="http://www.w3.org/2000/svg"');
        svg = svg.replace(/xmlns:xlink="&ns_xlink;"/g, 'xmlns:xlink="http://www.w3.org/1999/xlink"');
        svg = svg.replace(/&ns_svg;/g, 'http://www.w3.org/2000/svg');
        svg = svg.replace(/&ns_xlink;/g, 'http://www.w3.org/1999/xlink');
        svg = svg.replace(/<\?xml[^>]*\?>/i, '');

        // Remove scripts and inline event handlers
        svg = svg.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
        svg = svg.replace(/\s+on\w+="[^"]*"/gi, '');

        setSvgContent(svg);
      })
      .catch((error) => console.error('Map error:', error));
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMapClick = (event) => {
      const path = event.target.closest('path[id]');
      if (!path || !map.contains(path)) return;

      const pathId = path.id.toLowerCase().replace(/[_\s-]/g, '');

      const matchedState = states.find((state) => {
        const stateId = state.toLowerCase().replace(/[_\s-]/g, '');
        return stateId === pathId;
      });

      if (matchedState) {
        onSelect(matchedState);
      }
    };

    map.addEventListener('click', handleMapClick);
    return () => map.removeEventListener('click', handleMapClick);
  }, [states, onSelect, svgContent]);

  return (
    <div className="india-map-wrap">
      <div
        ref={mapRef}
        className="india-svg-container"
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />

      <div className="map-state-list">
        {states.map((state) => (
          <button
            type="button"
            key={state}
            className={`state-chip ${selected === state ? 'selected' : ''}`}
            onClick={() => onSelect(state)}
          >
            {state}
          </button>
        ))}
      </div>
    </div>
  );
}


function Compare(){const [states,setStates]=useState([]),[chosen,setChosen]=useState([]),[rows,setRows]=useState([]),[error,setError]=useState('');useEffect(()=>{api.get('/states').then(r=>setStates(r.data)).catch(()=>{})},[]);function toggle(s){setChosen(old=>old.includes(s)?old.filter(x=>x!==s):old.length<3?[...old,s]:old)}async function compare(){setError('');try{const r=await api.get('/states/compare',{params:{names:chosen.join(',')}});setRows(r.data)}catch(e){setError(e.response?.data?.message||'Could not compare states')}}const grouped=useMemo(()=>Object.groupBy?Object.groupBy(rows,r=>r.state_name):rows.reduce((a,r)=>((a[r.state_name]??=[]).push(r),a),{}),[rows]);return <><PageHead eyebrow="STATE BATTLE" title="Compare the states" desc="Choose two or three states and compare their historical carbon indicators."/><div className="panel"><div className="panel-head"><h3>Select up to three states</h3><span className="source-tag">{chosen.length}/3 SELECTED</span></div><div className="state-chips">{states.map(s=><button key={s} onClick={()=>toggle(s)} className={chosen.includes(s)?'state-chip selected':'state-chip'}>{s}</button>)}</div><button className="btn btn-primary" disabled={chosen.length<2} onClick={compare}>Compare selected states</button>{error&&<p className="error-msg">{error}</p>}</div>{rows.length>0&&<div className="panel chart-panel"><h3>Historical emissions comparison</h3><div className="chart-box"><Line data={{labels:[...new Set(rows.map(r=>r.year))],datasets:chosen.map((s,i)=>({label:s,data:(grouped[s]||[]).map(r=>r.carbon_emissions_mtco2),borderColor:['#16845b','#e07a32','#3976c6'][i],backgroundColor:['#16845b','#e07a32','#3976c6'][i],borderWidth:3,pointRadius:3,tension:.3}))}} options={{responsive:true,maintainAspectRatio:false}}/></div><div className="table-wrap"><table><thead><tr><th>State</th><th>Year</th><th>Emissions (MtCO₂)</th><th>Energy (TWh)</th><th>GDP (B INR)</th></tr></thead><tbody>{rows.filter(r=>r.year===Math.max(...rows.map(x=>x.year))).map(r=><tr key={r.state_name}><td><b>{r.state_name}</b></td><td>{r.year}</td><td>{money(r.carbon_emissions_mtco2)}</td><td>{money(r.energy_use_twh)}</td><td>{money(r.gdp_billion_inr)}</td></tr>)}</tbody></table></div></div>}</>}
function Footprint(){
 const [form,setForm]=useState({electricityKwh:120,renewablePercent:0,lpgCylinders:1,carKm:0,bikeKm:0,busKm:20,trainKm:0,domesticFlights:0,internationalFlights:0,diet:'mixed',meatMeals:4,wasteKg:3,recyclingPercent:25,clothingItems:2});
 const [result,setResult]=useState(null),[error,setError]=useState(''),[date,setDate]=useState(new Date().toISOString().slice(0,10)),[logs,setLogs]=useState([]);
 const update=(key,value)=>setForm(old=>({...old,[key]:value}));
 async function calculate(e){e.preventDefault();setError('');try{const r=await api.post('/footprint/calculate',form);setResult(r.data)}catch(e){setError(e.response?.data?.message||'Calculation failed')}}
 async function save(){try{await api.post('/footprint/log',{logDate:date,transportKg:result.transportKg,electricityKg:result.electricityKg,otherKg:result.otherKg,categoryBreakdown:result.breakdown});setError('Saved successfully.');load()}catch(e){setError(e.response?.data?.message||'Could not save entry')}}
 async function load(){const r=await api.get('/footprint/logs');setLogs(r.data)}useEffect(()=>{load().catch(()=>{})},[]);
 const number=(key,label,min=0,max=100000,step=1)=> <><label>{label}</label><input type="number" min={min} max={max} step={step} value={form[key]} onChange={e=>update(key,e.target.value)} required/></>;
 return <><PageHead eyebrow="PERSONAL CARBON PASSPORT" title="Calculate your footprint" desc="Add your monthly household habits to estimate category-wise carbon emissions."/><div className="content-grid footprint-layout"><form className="panel form-panel footprint-form" onSubmit={calculate}><h3>Monthly activity inputs</h3><p className="muted">Enter your average monthly usage. For travel and flights, use the monthly distance or yearly flight count as labelled.</p><div className="input-section"><h4>⚡ Electricity & energy</h4>{number('electricityKwh','Monthly electricity use (kWh)',0,100000,.1)}{number('renewablePercent','Share from renewable electricity (%)',0,100,1)}</div><div className="input-section"><h4>🔥 Cooking fuel</h4>{number('lpgCylinders','LPG cylinders used per month',0,30,.1)}</div><div className="input-section"><h4>🚗 Personal transport</h4>{number('carKm','Car distance per month (km)',0,10000,1)}{number('bikeKm','Motorcycle/scooter distance per month (km)',0,10000,1)}</div><div className="input-section"><h4>🚌 Public transport</h4>{number('busKm','Bus distance per month (km)',0,10000,1)}{number('trainKm','Train/metro distance per month (km)',0,10000,1)}</div><div className="input-section"><h4>✈️ Air travel</h4>{number('domesticFlights','Domestic flight segments per year',0,100,1)}{number('internationalFlights','International flight segments per year',0,100,1)}</div><div className="input-section"><h4>🥗 Food habits</h4><label>Diet pattern</label><select value={form.diet} onChange={e=>update('diet',e.target.value)}><option value="plant">Mostly plant-based</option><option value="mixed">Mixed diet</option><option value="highMeat">Meat-heavy diet</option></select>{number('meatMeals','Meat-based meals per week',0,21,1)}</div><div className="input-section"><h4>♻️ Waste & recycling</h4>{number('wasteKg','Household waste generated per week (kg)',0,500,.1)}{number('recyclingPercent','Share of waste recycled/composted (%)',0,100,1)}</div><div className="input-section"><h4>🛍️ Shopping</h4>{number('clothingItems','New clothing items purchased per month',0,100,1)}</div><button id="calculate-btn" className="btn btn-primary full">Calculate my footprint</button><small className="muted">Illustrative educational factors only; the result is not an official carbon audit.</small></form><section className="panel result-panel"><span className="eyebrow">YOUR MONTHLY ESTIMATE</span>{result?<><div className="result-number">{money(result.totalKg)} <small>kg CO₂e</small></div><div className="breakdown">{Object.entries(result.breakdown).map(([key,val])=><div key={key}><span>{key}</span><b>{money(val)} kg</b></div>)}</div><div className="largest-category"><b>Largest contributor:</b> {result.largestCategory}</div><h4>Suggestions</h4>{result.suggestions.map((x,i)=><p className="tip-row" key={i}><CheckCircle2 size={16}/>{x}</p>)}<label>Save this monthly entry</label><input type="date" value={date} onChange={e=>setDate(e.target.value)}/><button id="save-log-btn" className="btn btn-primary full" onClick={save}>Save entry</button><p className="tiny-note">{result.note}</p></>:<div className="empty"><span>🌍</span><b>Your estimate appears here</b><p>Complete the activity fields and calculate.</p></div>}{error&&<p className="feedback">{error}</p>}</section></div><section className="panel"><div className="panel-head"><h3>My carbon diary</h3><span className="source-tag">{logs.length} ENTRIES</span></div><div className="table-wrap"><table><thead><tr><th>Date</th><th>Transport</th><th>Electricity</th><th>Other categories</th><th>Total</th></tr></thead><tbody>{logs.map(l=><tr key={l.id}><td>{l.log_date}</td><td>{money(l.transport_kg)} kg</td><td>{money(l.electricity_kg)} kg</td><td>{money(l.other_kg)} kg</td><td><b>{money(l.total_kg)} kg</b></td></tr>)}</tbody></table></div></section></>;
}
function Simulator(){const [base,setBase]=useState(100),[tr,setTr]=useState(20),[er,setEr]=useState(20),[out,setOut]=useState(null);useEffect(()=>{api.post('/simulator',{baselineKg:Number(base),transportReductionPercent:tr,electricityReductionPercent:er}).then(r=>setOut(r.data)).catch(()=>{})},[base,tr,er]);return <><PageHead eyebrow="WHAT-IF LAB" title="Imagine a greener routine" desc="Adjust the sliders to explore possible reductions. These are scenarios, not guaranteed savings."/><div className="content-grid"><div className="panel form-panel"><h3>Change your habits</h3><label>Estimated monthly footprint (kg)</label><input type="number" min="0" value={base} onChange={e=>setBase(e.target.value)}/><div className="slider-label"><label>Transport reduction</label><b>{tr}%</b></div><input aria-label="Transport reduction" type="range" min="0" max="100" value={tr} onChange={e=>setTr(Number(e.target.value))}/><div className="slider-label"><label>Electricity reduction</label><b>{er}%</b></div><input aria-label="Electricity reduction" type="range" min="0" max="100" value={er} onChange={e=>setEr(Number(e.target.value))}/><div className="assumption">For this demo, the simulator assumes a 50/50 split when category-level baseline data is unavailable.</div></div><div className="panel simulator-result"><span className="eyebrow">YOUR SCENARIO</span><div className="saving-big">{money(out?.estimatedSavedKg)} <small>kg saved</small></div><div className="breakdown"><div><span>Baseline</span><b>{money(out?.baselineKg)} kg</b></div><div><span>New estimate</span><b>{money(out?.estimatedNewKg)} kg</b></div></div><div className="progress"><span style={{width:`${out&&out.baselineKg?Math.min(100,out.estimatedSavedKg/out.baselineKg*100):0}%`}}/></div><p className="muted">Estimated reduction under your selected assumptions.</p></div></div></>}
function Garden(){const [g,setG]=useState({growth:0,stage:1});useEffect(()=>{api.get('/garden').then(r=>setG(r.data))},[]);const trees=['🌱','🌿','🌳','🌲','🌳'];return <><PageHead eyebrow="YOUR VIRTUAL GREEN SPACE" title="Grow your Green Garden" desc="Complete learning activities and eco missions to help your virtual garden grow."/><div className="garden-scene"><div className="garden-sun">☀️</div><div className="garden-tree">{trees[g.stage-1]}</div><h2>Garden stage {g.stage} of 5</h2><p>{g.growth} completed activities recorded</p><div className="garden-progress"><span style={{width:`${Math.min(100,(g.growth%2)/2*100)}%`}}/></div><small>Keep completing missions and quizzes to grow your garden.</small></div><div className="stat-grid"><Stat label="Activities completed" value={g.growth} sub="Quizzes and eco missions" icon={CheckCircle2}/><Stat label="Garden stage" value={`${g.stage}/5`} sub="Your virtual progress" icon={TreePine}/></div></>}
function Challenges(){const [items,setItems]=useState([]),[msg,setMsg]=useState('');async function load(){const r=await api.get('/challenges');setItems(r.data)}useEffect(()=>{load()},[]);async function complete(id){setMsg('');try{const r=await api.post(`/challenges/${id}/complete`);setMsg(r.data.message);load()}catch(e){setMsg(e.response?.data?.message||'Could not complete challenge')}}return <><PageHead eyebrow="WEEKLY ECO MISSIONS" title="Turn good intentions into action" desc="Choose a challenge, complete it in real life and mark your progress."/><div className="challenge-grid">{items.map((c,i)=><div className="panel challenge-card" key={c.id}><div className="challenge-emoji">{['🌿','🚲','⚡','🌎','💧','♻️','🌳','🛍️'][i%8]}</div><span className="source-tag">{c.points} GREEN POINTS</span><h3>{c.title}</h3><p>{c.description}</p><button disabled={c.completed} className={c.completed?'btn btn-muted':'btn btn-primary'} onClick={()=>complete(c.id)}>{c.completed?'Completed ✓':'Mark as completed'}</button></div>)}</div>{msg&&<div className="feedback">{msg}</div>}</>}
function Quiz(){const [qs,setQs]=useState([]),[answers,setAnswers]=useState({}),[result,setResult]=useState(null),[error,setError]=useState('');async function load(){const r=await api.get('/quiz');setQs(r.data);setAnswers({});setResult(null)}useEffect(()=>{load()},[]);async function submit(){try{const r=await api.post('/quiz/submit',{answers:Object.entries(answers).map(([questionId,option])=>({questionId,option}))});setResult(r.data)}catch(e){setError(e.response?.data?.message||'Quiz submission failed')}}return <><PageHead eyebrow="QUIZ ARENA" title="Test your green knowledge" desc="Answer ten questions and earn points for your leaderboard profile."/><div className="panel quiz-panel">{result?<div className="quiz-result"><span>🏆</span><h2>You scored {result.score}/{result.total}</h2><p>{result.pointsAwarded} green points added to your profile.</p><div className="quiz-review"><h3>Answer review</h3>{result.review?.map((r,i)=><div className="quiz-review-item" key={r.id}><b>{i+1}. {r.question}</b><p>Your answer: {r.selected||'Not answered'} · Correct answer: {r.correctOption}</p><small>{r.explanation}</small></div>)}</div><button className="btn btn-primary" onClick={load}>Play again</button></div>:<>{qs.map((q,i)=><div className="question" key={q.id}><b>{i+1}. {q.question}</b>{['A','B','C','D'].map((letter,j)=><label className="option" key={letter}><input type="radio" name={`q${q.id}`} checked={answers[q.id]===letter} onChange={()=>setAnswers({...answers,[q.id]:letter})}/><span>{letter}. {q[`option_${letter.toLowerCase()}`]}</span></label>)}</div>)}<button className="btn btn-primary" disabled={!qs.length||Object.keys(answers).length!==qs.length} onClick={submit}>Submit answers</button>{error&&<p className="error-msg">{error}</p>}</>}</div></>}
function Leaderboard(){const [rows,setRows]=useState([]);useEffect(()=>{api.get('/leaderboard').then(r=>setRows(r.data))},[]);return <><PageHead eyebrow="COMMUNITY LEADERBOARD" title="Green champions" desc="A friendly ranking based on quiz and eco-challenge points."/><div className="panel"><div className="table-wrap"><table><thead><tr><th>Rank</th><th>Member</th><th>College</th><th>Green points</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td><b>{['🥇','🥈','🥉'][i]||i+1}</b></td><td>{r.name}</td><td>{r.college||'—'}</td><td><b>{r.points}</b></td></tr>)}</tbody></table></div></div></>}
function Impact(){const [pledges,setPledges]=useState({communityPledges:0,myPledges:0}),[text,setText]=useState('I will reduce unnecessary electricity use.'),[kg,setKg]=useState(100),[offset,setOffset]=useState(null),[msg,setMsg]=useState('');async function load(){const r=await api.get('/pledges/summary');setPledges(r.data)}useEffect(()=>{load()},[]);async function add(){try{await api.post('/pledges',{pledgeText:text});setMsg('Pledge added!');load()}catch(e){setMsg(e.response?.data?.message||'Could not save pledge')}}async function calc(){const r=await api.get('/offset',{params:{kg}});setOffset(r.data)}return <><PageHead eyebrow="GREEN IMPACT CENTRE" title="Make a commitment" desc="Record a personal pledge and explore an illustrative tree-equivalent estimate."/><div className="content-grid"><div className="panel form-panel"><h3>Green Pledge Wall</h3><label>Your pledge</label><textarea value={text} onChange={e=>setText(e.target.value)} rows="4"/><button className="btn btn-primary full" onClick={add}>Add my pledge</button><div className="pledge-count"><b>{pledges.communityPledges}</b><span>community pledges</span><b>{pledges.myPledges}</b><span>your pledges</span></div>{msg&&<p className="feedback">{msg}</p>}</div><div className="panel form-panel"><h3>Tree-equivalent estimator</h3><p className="muted">Explore a rough annual tree-uptake equivalent. This is not a verified offset or planting recommendation.</p><label>CO₂ amount (kg)</label><input type="number" min="0" value={kg} onChange={e=>setKg(e.target.value)}/><button className="btn btn-primary full" onClick={calc}>Estimate tree equivalent</button>{offset&&<div className="offset-result"><span>🌳</span><b>{money(offset.treesForOneYear)} tree-years</b><small>{offset.assumption}</small></div>}</div></div><div className="panel"><h3>Environmental initiatives</h3><p className="muted">Before participating or donating, verify the organization, project location, impact reporting and funding transparency.</p><ul className="initiative-list"><li><a href="https://moef.gov.in/" target="_blank" rel="noreferrer">Ministry of Environment, Forest and Climate Change</a> – official environment information.</li><li><a href="https://www.india.gov.in/" target="_blank" rel="noreferrer">National Portal of India</a> – government services and initiatives.</li></ul></div></>}
function Admin(){const [overview,setOverview]=useState(null),[question,setQuestion]=useState({question:'',options:['','','',''],correctOption:'A',explanation:''}),[challenge,setChallenge]=useState({title:'',description:'',points:10}),[msg,setMsg]=useState('');useEffect(()=>{api.get('/admin/overview').then(r=>setOverview(r.data)).catch(e=>setMsg(e.response?.data?.message||'Admin access required'))},[]);async function addQ(e){e.preventDefault();try{await api.post('/admin/quiz',question);setMsg('Quiz question added.');setQuestion({question:'',options:['','','',''],correctOption:'A',explanation:''})}catch(e){setMsg(e.response?.data?.message||'Could not add question')}}async function addC(e){e.preventDefault();try{await api.post('/admin/challenges',challenge);setMsg('Challenge added.')}catch(e){setMsg(e.response?.data?.message||'Could not add challenge')}}return <><PageHead eyebrow="ADMINISTRATION" title="Admin control centre" desc="Review platform statistics and add learning content or eco challenges."/><div className="stat-grid four">{overview&&Object.entries({Users:overview.users,'CSV records':overview.stateRecords,'Quiz questions':overview.quizQuestions,Pledges:overview.pledges}).map(([k,v])=><Stat key={k} label={k} value={v} sub="Current database count" icon={ShieldCheck}/>)}</div><div className="content-grid"><form className="panel form-panel" onSubmit={addQ}><h3>Add quiz question</h3><label>Question</label><input value={question.question} onChange={e=>setQuestion({...question,question:e.target.value})} required/>{question.options.map((o,i)=><React.Fragment key={i}><label>Option {['A','B','C','D'][i]}</label><input value={o} onChange={e=>setQuestion({...question,options:question.options.map((x,j)=>j===i?e.target.value:x)})} required/></React.Fragment>)}<label>Correct option</label><select value={question.correctOption} onChange={e=>setQuestion({...question,correctOption:e.target.value})}>{['A','B','C','D'].map(x=><option>{x}</option>)}</select><button className="btn btn-primary full">Add question</button></form><form className="panel form-panel" onSubmit={addC}><h3>Add eco challenge</h3><label>Title</label><input value={challenge.title} onChange={e=>setChallenge({...challenge,title:e.target.value})} required/><label>Description</label><textarea value={challenge.description} onChange={e=>setChallenge({...challenge,description:e.target.value})} required/><label>Points</label><input type="number" min="1" max="1000" value={challenge.points} onChange={e=>setChallenge({...challenge,points:Number(e.target.value)})}/><button className="btn btn-primary full">Add challenge</button></form></div>{msg&&<p className="feedback">{msg}</p>}<p className="tiny-note">State CSV import runs automatically on first backend startup when the state_emissions table is empty. For production, add a reviewed CSV replacement workflow with audit logs.</p></>}
export default function App(){const {user,setUser}=useAuth();const loc=useLocation();function auth(data){localStorage.setItem('greenpulse_token',data.token);localStorage.setItem('greenpulse_user',JSON.stringify(data.user));setUser(data.user)}function logout(){localStorage.removeItem('greenpulse_token');localStorage.removeItem('greenpulse_user');setUser(null)}const publicPage=loc.pathname==='/'||loc.pathname==='/login'||loc.pathname==='/register'||loc.pathname==='/states';return <>{publicPage?<Routes><Route path="/" element={<PublicHome/>}/><Route path="/login" element={<AuthPage mode="login" onAuth={auth}/>}/><Route path="/register" element={<AuthPage mode="register" onAuth={auth}/>}/><Route path="/states" element={<PublicStates/>}/></Routes>:<Shell user={user} onLogout={logout}><Routes><Route path="/dashboard" element={<Protected user={user}><Dashboard/></Protected>}/><Route path="/compare" element={<Protected user={user}><Compare/></Protected>}/><Route path="/footprint" element={<Protected user={user}><Footprint/></Protected>}/><Route path="/simulator" element={<Protected user={user}><Simulator/></Protected>}/><Route path="/garden" element={<Protected user={user}><Garden/></Protected>}/><Route path="/challenges" element={<Protected user={user}><Challenges/></Protected>}/><Route path="/quiz" element={<Protected user={user}><Quiz/></Protected>}/><Route path="/leaderboard" element={<Protected user={user}><Leaderboard/></Protected>}/><Route path="/impact" element={<Protected user={user}><Impact/></Protected>}/><Route path="/admin" element={<Protected user={user} admin><Admin/></Protected>}/><Route path="*" element={<Navigate to={user?'/dashboard':'/login'}/>}/></Routes></Shell>}</>}
function PublicStates(){return <div className="public-state"><Link to="/" className="brand"><span className="brand-icon"><Leaf/></span><span>greenpulse<small>CARBON INTELLIGENCE</small></span></Link><States/></div>}
