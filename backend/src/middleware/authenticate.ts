import { Request, Response, NextFunction } from "express";
import { JwtLib, TokenPayload } from "../lib/jwt";

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      error: "No token provided",
      code: "AUTH_UNAUTHORIZED"
    });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      error: "Invalid token format",
      code: "AUTH_UNAUTHORIZED"
    });
  }

  const decoded = JwtLib.verifyToken(token);
  if (!decoded) {
    return res.status(401).json({
      success: false,
      error: "Invalid or expired token",
      code: "AUTH_UNAUTHORIZED"
    });
  }

  req.user = decoded as TokenPayload;
  next();
};
