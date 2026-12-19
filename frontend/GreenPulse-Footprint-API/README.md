# GreenPulse – Footprint Calculation API

## 1. Project Description
GreenPulse Footprint Calculation API is a standalone backend application developed using TypeScript, Node.js and Express.js. It calculates an estimated carbon footprint based on household electricity usage, transportation, LPG consumption, waste and lifestyle inputs.

## 2. Technologies Used
- TypeScript
- Node.js
- Express.js

## 3. API Endpoint
POST `/api/footprint/calculate`

The API accepts footprint details in JSON format and returns the calculated carbon footprint.

## 4. Concepts Demonstrated

**Exception Handling:** Validates input values and handles errors using try-catch and Express error-handling middleware.

**Typed Promises:** The calculation function returns `Promise<FootprintResult>`.

**Async/Await:** The API waits for the asynchronous calculation before returning the response.

## 5. Validation
- Rejects negative numerical inputs.
- Rejects percentages greater than 100.
- Returns a 404 response for unknown routes.

## 6. How to Run

Install dependencies:

`npm install`

Start the development server:

`npm run dev`

Build the project:

`npm run build`

## 7. Note
The calculation uses illustrative emission factors for educational demonstration. It is a standalone microproject and does not modify or connect to the deployed GreenPulse website.