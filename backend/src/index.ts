import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
// Routes will be imported here
import authRoutes from "./routes/auth.routes";
import employeeRoutes from "./routes/employee.routes";
import customerRoutes from "./routes/customer.routes";
import loanRoutes from "./routes/loan.routes";
import collectionRoutes from "./routes/collection.routes";
import accountingRoutes from "./routes/accounting.routes";
import pendingRoutes from "./routes/pending.routes";
import marketingRoutes from "./routes/marketing.routes";
import managerRoutes from "./routes/manager.routes";
import gpsRoutes from "./routes/gps.routes";
import notificationRoutes from "./routes/notification.routes";
import adminRoutes from "./routes/admin.routes";
import { AccountingService } from "./services/accounting.service";

const app = express();
const server = createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGINS?.split(",") || "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGINS?.split(",") || "*",
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Socket.io connection handling
io.on("connection", (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);
  
  // Custom authentication for sockets can be implemented here later
  socket.on("join-room", (room) => {
    socket.join(room);
    console.log(`[Socket] ${socket.id} joined room: ${room}`);
  });

  socket.on("disconnect", () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// Attach io to request for use in controllers
app.use((req, res, next) => {
  req.app.set("io", io);
  next();
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/employees", employeeRoutes);
app.use("/api/v1/customers", customerRoutes);
app.use("/api/v1/loans", loanRoutes);
app.use("/api/v1/collection", collectionRoutes);
app.use("/api/v1/accounting", accountingRoutes);
app.use("/api/v1/pending", pendingRoutes);
app.use("/api/v1/marketing", marketingRoutes);
app.use("/api/v1/manager", managerRoutes);
app.use("/api/v1/gps", gpsRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/admin", adminRoutes);

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error("Unhandled error:", err);
  
  // Send sanitized error
  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message,
    code: err.code || "INTERNAL_ERROR"
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, async () => {
  console.log(`[Server] Running on port ${PORT} in ${process.env.NODE_ENV} mode`);
  
  // Seed accounting masters
  try {
    await AccountingService.seedAccountingMasters();
  } catch (err) {
    console.error("Failed to seed accounting masters:", err);
  }
});
