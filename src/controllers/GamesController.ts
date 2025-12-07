/**
 * @module GameRoutes
 */

import * as model from "../models/GameModel.js";
import express, { Request, response, Response } from "express";
import { handleDatabaseError } from "./DatabaseErrorHandler.js";
import { ObjectId } from "mongodb";
import { DatabaseError } from "../models/DatabaseError.js";
import { InvalidInputError } from "../models/InvalidInputError.js";
import logger from "../logger.js";
import { authenticateUser } from "./UsersAndLoginController.js";

const router = express.Router();
const routeRoot = "/games";

/**
 * @summary Approves a game by ID and moves it to the approved list
 * @throws {InvalidInputError} If the ID is invalid or game can't be approved
 * @throws {DatabaseError} If a database operation fails
 */
router.post("/approved/:id", AddApproveGameController);
async function AddApproveGameController(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const gameId = new ObjectId(request.params.id);
    const game = await model.ApproveGame(gameId);
    response.status(200).json({
      ...game,
      publicationDate: new Date(game.publicationDate),
    });
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Retrieves an approved game by ID
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.get("/approved/:id", GetSingleApproveGameController);
async function GetSingleApproveGameController(
  request: Request,
  response: Response
): Promise<void> {
  authenticateUser(request);
  try {
    const gameId = new ObjectId(request.params.id);
    const game = await model.ReadSingleApprovedGame(gameId);
    response.status(200).json(game);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Retrieves an approved game by title
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.get("/approved/title/:title", GetSingleApproveGameByTitleController);
async function GetSingleApproveGameByTitleController(
  request: Request,
  response: Response
): Promise<void> {
  authenticateUser(request);
  try {
    const gameTitle = request.params.title;
    const games = await model.ReadSingleApprovedByTitle(gameTitle);
    response.status(200).json(games);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Retrieves all approved games
 * @throws {DatabaseError}
 */
router.get("/approved/", GetAllApproveGamesController);
async function GetAllApproveGamesController(
  request: Request,
  response: Response
): Promise<void> {
  authenticateUser(request);
  try {
    const games = await model.ReadAllApprovedGames();
    response.status(200).json(games);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Updates an approved game by ID
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.put("/approved/:id", UpdateApproveGameController);
async function UpdateApproveGameController(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const gameId = new ObjectId(request.params.id);
    const {
      title,
      publisher,
      developer,
      publicationDate,
      picture,
      genres,
      links,
    } = request.body;

    const updatedGame = await model.UpdateApprovedGame(
      gameId,
      title,
      publisher,
      developer,
      new Date(publicationDate),
      picture,
      genres,
      links
    );
    response.status(200).json(updatedGame);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Deletes an approved game by ID
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.delete("/approved/:id", DeleteApproveGameController);
async function DeleteApproveGameController(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const gameId = new ObjectId(request.params.id);
    const deletedGame = await model.DeleteApprovedGame(gameId);
    response.status(200).json(deletedGame);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Adds a new game to the unapproved list
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.post("/unapproved", addGame);
async function addGame(request: Request, response: Response): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  const {
    title,
    publisher,
    developer,
    publicationDate,
    picture,
    genres,
    links,
  } = request.body;
  try {
    const newGame = await model.AddGameToUnapproved(
      title,
      publisher,
      developer,
      publicationDate,
      picture,
      genres,
      links
    );
    response.status(200).json({
      ...newGame,
      publicationDate: new Date(newGame.publicationDate),
    });
  } catch (err: unknown) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Retrieves all unapproved games
 * @throws {DatabaseError}
 */
router.get("/unapproved/", getAllUnapprovedGames);
async function getAllUnapprovedGames(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const games = await model.ReadAllUnapprovedGames();
    response.status(200).json(games);
  } catch (err: unknown) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Retrieves a single unapproved game by ID
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.get("/unapproved/:id", getSingleUnapprovedGameById);
async function getSingleUnapprovedGameById(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  const gameId = new ObjectId(request.params.id);
  try {
    const game = await model.ReadSingleUnapprovedGame(gameId);
    response.status(200).json(game);
  } catch (err: unknown) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Retrieves a single unapproved game by title
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.get("/unapproved/title/:title", getSingleUnapprovedGameByTitle);
async function getSingleUnapprovedGameByTitle(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const gameTitle = request.params.title;
    const games = await model.ReadSingleUnapprovedByTitle(gameTitle);
    response.status(200).json(games);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Retrieves a single unapproved game by name (case-insensitive)
 * @throws {DatabaseError}
 */
router.get("/unapproved/name/:name", getSingleUnapprovedGameByName);
async function getSingleUnapprovedGameByName(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  const gameName = request.params.name;
  try {
    const games = await model.ReadAllUnapprovedGames();
    const game = games.find(
      (g) => g.title.toLowerCase() === gameName.toLowerCase()
    );
    if (!game) {
      response
        .status(404)
        .json({ error: `Game with name ${gameName} not found.` });
      return;
    }
    response.status(200).json(game);
  } catch (err: unknown) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Updates an unapproved game by ID
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.put("/unapproved/:id", updateUnapprovedGame);
async function updateUnapprovedGame(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  const gameId = new ObjectId(request.params.id);
  const {
    title,
    publisher,
    developer,
    publicationDate,
    picture,
    genres,
    links,
  } = request.body;
  try {
    const updatedGame = await model.UpdateUnapprovedGame(
      gameId,
      title,
      publisher,
      developer,
      publicationDate,
      picture,
      genres,
      links
    );
    response.status(200).json(updatedGame);
  } catch (err: unknown) {
    handleDatabaseError(err, response);
  }
}

/**
 * @summary Deletes an unapproved game by ID
 * @throws {InvalidInputError}
 * @throws {DatabaseError}
 */
router.delete("/unapproved/:id", deleteUnapprovedGame);
async function deleteUnapprovedGame(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const gameId = new ObjectId(request.params.id);
    const deletedGame = await model.DeleteUnapprovedGame(gameId);
    response.status(200).json(deletedGame);
  } catch (err: unknown) {
    handleDatabaseError(err, response);
  }
}

export { router, routeRoot };
