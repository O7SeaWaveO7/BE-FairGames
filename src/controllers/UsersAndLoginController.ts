import * as users from "../models/UserModel.js";
import express, { Request, response, Response } from "express";
import { handleDatabaseError } from "./DatabaseErrorHandler.js";
import logger from "../logger.js";
import {
  Session,
  createSession,
  getSession,
  deleteSession,
} from "./session.js";

const router = express.Router();
const routeRoot = "/users";

// POST route to create a new user with login
router.post("/", AddNewUserWithLogin);
async function AddNewUserWithLogin(
  request: Request,
  response: Response
): Promise<void> {
  try {
    const username = request.body.username;
    const password = request.body.password;
    const pfp = request.body.pfp;
    const isAdmin = request.body.isAdmin;

    let result = await users.AddUser(username, pfp, password, isAdmin);

    logger.info(
      `New user ${result.user.username}${
        result.isAdmin ? " (Admin) " : " "
      } added.`
    );
    const sessionId = createSession(result.user, result.isAdmin, 10);
    const session = getSession(sessionId);
    if (!session) {
      throw new Error("Session not found");
    }
    response.cookie("sessionId", sessionId, {
      expires: session.expires,
      httpOnly: true,
    });
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// GET route to login (validate password and get the user)
router.post("/login", Login);
async function Login(request: Request, response: Response): Promise<void> {
  try {
    const username = request.body.username;
    const password = request.body.password;

    let result = await users.Login(username, password);

    logger.info(
      `User ${result.user.username}${
        result.isAdmin ? " (Admin) " : " "
      } logged in successfully.`
    );
    const sessionId = createSession(result.user, result.isAdmin, 10);
    const session = getSession(sessionId);
    if (!session) {
      throw new Error("Session not found");
    }
    response.cookie("sessionId", sessionId, {
      expires: session.expires,
      httpOnly: true,
    });
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

router.delete("/logout", Logout);
async function Logout(request: Request, response: Response): Promise<void> {
  const authenticatedUser = authenticateUser(request);

  if (!authenticatedUser) {
    response.sendStatus(401); // Unauthorized access
    return;
  }

  // Delete the session from the session store
  deleteSession(authenticatedUser.sessionId);
  logger.info("Logged out user " + authenticatedUser.userSession.user.username);

  response.sendStatus(200); // Send a success response
  return;

  // Clear cookie
  response.clearCookie("sessionId");
}

// DELETE route to delete a user (if a valid password is provided with the username)
router.delete("/", DeleteUser);
async function DeleteUser(request: Request, response: Response): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  } else {
    if (!authenticatedSession.userSession.isAdmin) {
      response.sendStatus(401); // Unauthorized access
      return;
    }
  }
  try {
    const username = request.body.username;
    const password = request.body.password;

    let result = await users.DeleteUser(username, password);

    logger.info(`User ${result.username} deleted successfully.`);
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

router.get("/session", GetSession);
async function GetSession(request: Request, response: Response): Promise<void> {
  try {
    const authenticatedSession = authenticateUser(request);

    if (!authenticatedSession) {
      response.status(401).json({ error: "Not logged in" });
      return;
    }

    const username = authenticatedSession.userSession.user.username;
    const user = await users.ReadSingleUser(username);

    response.status(200).json(user);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// GET route to read a single user
router.get("/:username", GetUser);
async function GetUser(request: Request, response: Response): Promise<void> {
  try {
    const username = request.params.username;

    let result = await users.ReadSingleUser(username);

    logger.info(`User ${result.username} found successfully.`);
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// PUT route to update the user profile
router.put("/", UpdateUser);
async function UpdateUser(request: Request, response: Response): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  try {
    const username = request.body.username;
    const pfp = request.body.pfp;

    if (username !== authenticatedSession.userSession.user.username) {
      response.sendStatus(401); // Unauthorized access
      return;
    }

    let result = await users.UpdatePFP(username, pfp);

    logger.info(`User ${result.username} updated successfully.`);
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// PUT route to update the user profile
router.put("/login/", UpdateLogin);
async function UpdateLogin(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  try {
    const username = request.body.username;
    const password = request.body.password;
    const isAdmin = request.body.isAdmin;

    if (username !== authenticatedSession.userSession.user.username) {
      response.sendStatus(401); // Unauthorized access
      return;
    }

    let result = await users.UpdatePasswordAndCredentials(
      username,
      password,
      isAdmin
    );

    logger.info(`Login ${result.username} updated successfully.`);
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

router.get("/", GetAllUsers);
async function GetAllUsers(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  } else {
    if (!authenticatedSession.userSession.isAdmin) {
      response.sendStatus(403); // Forbidden
      return;
    }
  }
  try {
    let result = await users.ReadAllUsers();

    logger.info("Users found:");
    console.table(result);
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

interface AuthenticatedUser {
  sessionId: string;
  userSession: Session;
}
function authenticateUser(request: Request): AuthenticatedUser | null {
  // If this request doesn't have any cookies, that means it isn't authenticated. Return null.
  if (!request.cookies) {
    return null;
  }
  // We can obtain the session token from the requests cookies, which come with every request
  const sessionId = request.cookies["sessionId"];
  if (!sessionId) {
    // If the cookie is not set, return null
    return null;
  }
  // We then get the session of the user from our session map
  const userSession = getSession(sessionId);
  if (!userSession) {
    return null;
  }
  // If the session has expired, delete the session from our map and return null
  if (userSession.isExpired()) {
    deleteSession(sessionId);
    return null;
  }
  return { sessionId, userSession }; // Successfully validated
}

function refreshSession(
  request: Request,
  response: Response
): string | undefined {
  const authenticatedUser = authenticateUser(request);

  if (!authenticatedUser) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  // Create and store a new Session object that will expire in 2 minutes.
  const newSessionId: string = createSession(
    authenticatedUser.userSession.user,
    authenticatedUser.userSession.isAdmin,
    2
  );
  // Delete the old entry in the session map
  deleteSession(authenticatedUser.sessionId);

  const newSession = getSession(newSessionId);
  // If session is undefined (shouldn't happen, but just in case), clear out cookie
  if (!newSession) {
    response.clearCookie("sessionId"); // essentially the user is no longer authenticated
  } else {
    // Set the session cookie to the new id we generated, with a renewed expiration time
    response.cookie("sessionId", newSessionId, {
      expires: newSession.expires,
      httpOnly: true,
    });
  }
  return newSessionId;
}

export { router, routeRoot, authenticateUser, refreshSession };
