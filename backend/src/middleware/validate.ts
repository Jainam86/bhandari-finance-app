import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";

export const validate = (schema: ZodSchema) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void | Response> => {
    try {
      // Typically validate body per TRD principles
      schema.parse(req.body);
      next();
    } catch (error: any) {
      if (error && typeof error === 'object' && 'errors' in error) {
        return res.status(400).json({
          success: false,
          error: "Validation Error",
          code: "VALIDATION_ERROR",
          details: (error.errors as any[]).map((e: any) => ({ path: e.path.join('.'), message: e.message }))
        });
      }
      return res.status(500).json({
        success: false,
        error: "Internal validation error",
        code: "INTERNAL_ERROR"
      });
    }
  };
};
