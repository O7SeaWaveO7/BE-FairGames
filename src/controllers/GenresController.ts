import * as model from "../models/GenreModel.js";
import express, { Request, Response } from "express";
import { DatabaseError } from "../models/DatabaseError.js";
import { InvalidInputError } from "../models/InvalidInputError.js";
import logger from "../logger.js";
import { authenticateUser } from "./UsersAndLoginController.js";
import { handleDatabaseError } from "./DatabaseErrorHandler.js";

const router = express.Router();
const routeRoot = "/genres";

// POST /genres
/**
 * @summary Adds a new genre to the database
 * @description This endpoint allows the admin to add a new genre by providing the genre's name.
 * @route {POST} /genres
 * @param {string} name.body.required - The name of the genre
 * @returns {object} 200 - The newly added genre object
 * @returns {object} 400 - Invalid input data (e.g., empty name)
 * @returns {object} 500 - Database error or unexpected error
 */
router.post("/", AddGenreController);
async function AddGenreController(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const genreName = request.body.name;
    const genre = await model.AddGenre(genreName);
    response.status(200).json(genre);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// GET /genres/:name
/**
 * @summary Retrieves a single genre by name
 * @description This endpoint allows retrieving a genre by its name. It returns the genre details from the database.
 * @route {GET} /genres/{name}
 * @param {string} name.path.required - The name of the genre
 * @returns {object} 200 - Genre details for the specified genre name
 * @returns {object} 400 - Genre not found or invalid input
 * @returns {object} 500 - Database error or unexpected error
 */
router.get("/:name", ReadSingleGenreController);
async function ReadSingleGenreController(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const genreName = request.params.name;
    const genre = await model.ReadSingleGenre(genreName);
    response.status(200).json(genre);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// GET /genres
/**
 * @summary Retrieves all genres
 * @description This endpoint allows retrieving all genres from the database.
 * @route {GET} /genres
 * @returns {object[]} 200 - List of all genres
 * @returns {object} 500 - Database error or unexpected error
 */
router.get("/", ReadAllGenreController);
async function ReadAllGenreController(
  request: Request,
  response: Response
): Promise<void> {
  authenticateUser(request);
  try {
    const allGenres = await model.ReadAllGenres();
    response.status(200).json(allGenres);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// PUT /genres/:name
/**
 * @summary Updates the name of an existing genre
 * @description This endpoint allows the admin to update an existing genre's name.
 * @route {PUT} /genres/{name}
 * @param {string} name.path.required - The name of the genre to update
 * @param {string} name.body.required - The new name for the genre
 * @returns {object} 200 - Updated genre details
 * @returns {object} 400 - Invalid input data or genre not found
 * @returns {object} 500 - Database error or unexpected error
 */
router.put("/:name", UpdateGenreController);
async function UpdateGenreController(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const oldGenre = request.params.name;
    const newGenre = request.body.name;
    const genreUpdated = await model.UpdateGenre(oldGenre, newGenre);
    response.status(200).json(genreUpdated);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

// DELETE /genres/:name
/**
 * @summary Deletes an existing genre
 * @description This endpoint allows the admin to delete a genre by its name.
 * @route {DELETE} /genres/{name}
 * @param {string} name.path.required - The name of the genre to delete
 * @returns {object} 200 - Result of the delete operation
 * @returns {object} 400 - Genre not found or invalid input
 * @returns {object} 500 - Database error or unexpected error
 */
router.delete("/:name", DeleteGenreController);
async function DeleteGenreController(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession || !authenticatedSession.userSession.isAdmin) {
    response.sendStatus(401);
    return;
  }
  try {
    const deleteGenre = request.params.name;
    const result = await model.DeleteGenre(deleteGenre);
    response.status(200).json(result);
  } catch (err) {
    handleDatabaseError(err, response);
  }
}

export { router, routeRoot };
