import express from "express";
import pinohttp from "pino-http";
import logger from "./logger.js";
import bodyParser from "body-parser";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();
const httpLogger = pinohttp({
  logger: logger,
});
app.use(httpLogger);

// errorController must always be last in this list
const controllers: string[] = [
  "homeController.js",
  "GamesController.js",
  "GenresController.js",
  "UsersAndLoginController.js",
  "ReviewsController.js",
  "errorController.js",
];

app.use(cors({
  origin: 'http://localhost:3000', 
  credentials: true,              
}));
app.use(express.json());
// Configuring body parser middleware
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(cookieParser());

async function registerControllers() {
  for (const controllerName of controllers) {
    try {
      const controllerRoutes = await import(`./controllers/${controllerName}`);
      if (
        controllerRoutes &&
        controllerRoutes.routeRoot &&
        controllerRoutes.router
      ) {
        app.use(controllerRoutes.routeRoot, controllerRoutes.router);
      } else {
        throw new Error(`Invalid controller format: ${controllerName}`);
      }
    } catch (error) {
      console.log(error);
      throw error; // Could fail gracefully, but this would hide bugs later on
    }
  }
}

await registerControllers();

export default app;
