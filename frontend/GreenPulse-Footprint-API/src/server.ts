
import express, { Request, Response, NextFunction } from "express";
import { calculateFootprint } from "./calculator";
import { FootprintInput } from "./types";

const app = express();
const PORT = 5000;

app.use(express.json());

// Main API endpoint
app.post(
  "/api/footprint/calculate",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body as FootprintInput;

      const result = await calculateFootprint(input);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
);

// Handle invalid routes
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "API route not found."
  });
});

// Centralized exception handling
app.use(
  (error: Error, req: Request, res: Response, next: NextFunction) => {
    res.status(400).json({
      success: false,
      message: error.message || "Something went wrong."
    });
  }
);

app.listen(PORT, () => {
  console.log(`GreenPulse API running at http://localhost:${PORT}`);
});
