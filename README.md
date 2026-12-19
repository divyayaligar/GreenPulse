# GreenPulse – India's Carbon Footprint & Sustainability Platform

A React + Express + MySQL project using the supplied `CO2 emissions India.csv` for state-level historical analytics.

## 1. Requirements
- Node.js 20+ and npm
- MySQL 8+
- Python 3.10+
- Google Chrome (for Selenium)

## 2. Project setup
Open this folder in VS Code.

### Database
1. Start MySQL.
2. Open MySQL Workbench or the MySQL command line.
3. Run `database/schema.sql`.
4. Copy `backend/.env.example` to `backend/.env` and enter your MySQL credentials and a long JWT secret.

### Backend
```bash
cd backend
npm install
npm run dev
```
The API runs at `http://localhost:5000`. On first startup, it imports the CSV into `state_emissions` if the table is empty.

Create an administrator after starting the backend:
```bash
npm run create-admin -- --email admin@example.com --password ChangeMe123! --name "GreenPulse Admin"
```
Use a strong private password. Do not use the example password in a deployed site.

### Frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## 3. Demo account
Register a normal user through the website. Personal tools require login.
The public state explorer is available without login. Admin pages require an account with role `admin`.

## 4. Selenium tests
Start MySQL, backend and frontend first. In another terminal:
```bash
cd selenium-tests
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
python run_tests.py
```
Set `TEST_EMAIL` and `TEST_PASSWORD` environment variables to an existing test account if needed. The script registers a unique test account by default and writes `test-report.txt`.

## 5. Dataset notes
CSV columns:
- `State`
- `Year`
- `Carbon_Emissions_MtCO2`
- `GDP_BillionINR`
- `Urbanization_Percent`
- `Energy_Use_TWh`

The dataset has historical state-level values. It does not contain transport, household, industry, agriculture or individual emissions breakdowns. The app therefore does not present those as CSV facts. Personal calculator estimates use clearly labelled illustrative factors in `backend/src/config/emissionFactors.js`; replace them with factors approved by your course/project guide and cite their sources in your report.

## 6. Implemented modules
- Registration, login, logout and protected personal APIs
- CSV-backed state explorer and 2/3-state comparison
- Historical state charts and year selection
- Multi-category household footprint calculator and activity log
- Monthly goal tracker and footprint trend
- What-if simulator with adjustable reduction assumptions
- Personalized tips based on largest personal category
- Quiz, points, leaderboard
- Eco challenges, pledges and virtual garden progress
- Tree-offset estimate with an explicit illustrative assumption
- Admin data overview and quiz/challenge management endpoints
- Selenium smoke and functional tests

## 7. Security / academic-project notes
- Passwords are hashed with bcrypt.
- JWT is stored in localStorage for this learning project. For production, prefer secure, HttpOnly cookies, CSRF protection, HTTPS, rate limiting and stronger validation.
- Admin creation is a command-line operation. Never expose an admin registration option to public users.
- This is an educational project, not an official emissions inventory or carbon-offset certification service.


## Upgraded GreenPulse features (December 2026)
- State Battle now uses separate colours for each selected state.
- India Explorer includes a state choropleth map. Map boundary data is loaded from a public GeoJSON URL; state emissions and year values come from the local CSV-backed API. If the GeoJSON host is unavailable, the state selector chips remain usable.
- Quiz Arena now serves 10 random questions per attempt, and displays answer explanations after submission. The backend adds a larger starter question bank on startup.
- The footprint calculator now accepts monthly electricity, renewable share, LPG, personal/public travel, annual flight segments, diet, meat meals, waste, recycling and clothing inputs. Results are category-wise and can be saved in the diary.
- Eight additional eco missions are seeded automatically when the backend starts. Existing completed missions remain unchanged.

### Emissions-factor note
The personal calculator uses clearly labelled illustrative demonstration factors in `backend/src/config/emissionFactors.js` and in the calculation route. They are not official India-specific audited factors. Keep the disclaimer visible and replace these values with verified, cited factors before making research or policy claims. The state map uses only the supplied state emissions CSV.

### Existing database upgrade
On backend startup, GreenPulse adds the optional `category_breakdown` JSON column to `footprint_logs` if it is missing, and seeds the new quiz questions and missions without duplicating titles. Keep your existing `backend/.env` file; do not replace it with `.env.example`.
