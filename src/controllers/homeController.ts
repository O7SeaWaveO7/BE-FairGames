import express, { Request, Response } from 'express';
import { authenticateUser, refreshSession } from './UsersAndLoginController.js';
import logger from '../logger.js';
const router = express.Router();
const routeRoot = "/";

/**
 * @summary show home default welcome page
 */
router.get("/", showHomeController);
function showHomeController(request: Request, response: Response) : void {
  const authenticatedUser = authenticateUser(request);
  if (!authenticatedUser) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  logger.info(`User ${authenticatedUser.userSession.user.username} is authorized for home page`);

  response.status(200);
  refreshSession(request, response);
  response.send("Welcome to FairGames engine");
}

export {router, routeRoot};
