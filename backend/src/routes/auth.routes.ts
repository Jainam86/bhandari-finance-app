import { Router } from "express";
import { AuthService } from "../services/auth.service";
import { validate } from "../middleware/validate";
import { loginSchema } from "../../../shared/zod-schemas";
import { JwtLib } from "../lib/jwt";

const router = Router();

// POST /api/v1/auth/login
router.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const { emp_id, password } = req.body;
    const result = await AuthService.login(emp_id, password);

    const isProd = process.env.NODE_ENV === "production";
    
    // Refresh token in httpOnly cookie - expires in 7 days
    res.cookie("refresh_token", result.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, 
    });

    res.json({ 
      success: true, 
      data: { 
        employee: result.employee, 
        accessToken: result.token 
      } 
    });
  } catch (error) {
    next(error);
  }
});

export default router;
