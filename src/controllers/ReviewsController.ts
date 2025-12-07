import express, { Request, response, Response } from "express";
import { DatabaseError } from "../models/DatabaseError.js";
import { InvalidInputError } from "../models/InvalidInputError.js";
import logger from "../logger.js";
import * as model from "../models/ReviewModel.js";
import { ObjectId } from "mongodb";
import { authenticateUser } from "./UsersAndLoginController.js";

const router = express.Router();
const routeRoot = "/reviews";

/**
 * Handles POST request to add a new review for a specific game.
 *
 * Extracts the review description, rating, gameId, and username from the request body,
 * validates the input, and inserts the review into the database.
 *
 * @param {Request} request - The HTTP request object containing the review details in the body: description: string, rating: number, gameId: string and username: string
 * @param {Response} response - The HTTP response object used to send the status and result.
 *
 * @throws {InvalidInputError} - If the user enters invalid input will throw an error.
 * @throws {DatabaseError} - If there's an issue with the database.
 * @throws {Error} - For unexpected errors.
 *
 * @returns {Promise<void>} - A promise that resolves when the response has been sent.
 */
router.post("/", addReview);
async function addReview(request: Request, response: Response): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  try {
    const result: model.Review | null = await model.AddReview(
      request.body.description,
      request.body.rating,
      request.body.gameId,
      request.body.username
    );
    if (result === null) {
      response.status(400).json({ error: "review not added." });
      return;
    }
    response.status(200).json({
      description: result.description,
      rating: result.rating,
      gameId: result.gameId,
      username: result.reviewerUsername,
    });

    logger.info("Successfully added a review.");
  } catch (error: unknown) {
    if (error instanceof InvalidInputError) {
      console.error("invalid");
      response.status(400);
      response.send({
        errorMessage:
          "Validation error trying to add a review: " + error.message,
      });
      logger.error("Error: Invalid inputs for review: " + error);
    } else if (error instanceof DatabaseError) {
      response.status(500);
      response.send({
        errorMessage: "System error trying to add a review: " + error.message,
      });
      logger.error("Error: database error in add review: " + error);
    } else {
      response.status(500);
      response.send("An unexpected error occurred");
      logger.error(error);
    }
  }
}

/**
 * Handles the GET request to retrieve all reviews for a specific game.
 *
 * Gets the gameId from the request parameters,
 * uses it to fetch all reviews related to that game from the database
 * and sends them back as a JSON response.
 * If it can't find the specific gameId it will throw an error.
 *
 * @param {Request} request - The HTTP request object containing the game id.
 * @param {Response} response - The HTTP response object to send the reviews as JSON if successful.
 *
 * @throws {InvalidInputError} - If the gameId is invalid or missing.
 * @throws {DatabaseError} - If there is an issue with the database.
 * @throws {Error} - For unexpected errors.
 *
 * @returns {Promise<void>} - Returns a promise that resolves when the response is sent.
 */
router.get("/game/:id", getAllGameReviews);
async function getAllGameReviews(
  request: Request,
  response: Response
): Promise<void> {
  authenticateUser(request);
  try {
    const gameId = new ObjectId(request.params.id);
    if (!gameId) throw new InvalidInputError("Error, the gameId is invalid");

    const result: model.Review[] = await model.readAllReviews(gameId);
    response.status(200).json(result);
    logger.info("Successfully got all reviews.");
  } catch (error: unknown) {
    if (error instanceof InvalidInputError) {
      response.status(400);
      response.send({
        errorMessage:
          "Validation error trying to get all reviews: " + error.message,
      });
      logger.error("Error: Invalid inputs for getAllReviews: " + error);
    } else if (error instanceof DatabaseError) {
      response.status(500);
      response.send({
        errorMessage:
          "System error trying to get all reviews: " + error.message,
      });
      logger.error("Error: database error in getAllReviews: " + error);
    } else {
      response.status(500).json({ error: "An unexpected error occurred" });
      logger.error(error);
    }
  }
}

/**
 * Handles the GET request to retrieve all reviews written by a specific user.
 *
 * Gets the username from the request parameters,
 * fetches all reviews associated with that username,
 * and sends them back as a JSON response.
 *
 * @param {Request} request - The HTTP request containing the username.
 * @param {Response} response - The HTTP response to send back the reviews.
 *
 * @throws {InvalidInputError} - If the username is invalid or missing.
 * @throws {DatabaseError} - If there's a database error.
 * @throws {Error} - For unexpected errors.
 *
 * @returns {Promise<void>} - Resolves when response is sent.
 */
router.get("/user/:username", getAllUserReviews);
async function getAllUserReviews(
  request: Request,
  response: Response
): Promise<void> {
  authenticateUser(request);
  try {
    const username = request.params.username?.trim();
    if (!username) {
      throw new InvalidInputError("Error: username is required.");
    }
    const result: model.Review[] = await model.readAllReviewsByUser(username);
    response.status(200).json(result);
    logger.info(`Successfully retrieved all reviews for user: ${username}`);
  } catch (error: unknown) {
    if (error instanceof InvalidInputError) {
      response.status(400).json({
        errorMessage: "Validation error: " + error.message,
      });
      logger.error("Invalid input in getAllUserReviews: " + error.message);
    } else if (error instanceof DatabaseError) {
      response.status(500).json({
        errorMessage: "Database error: " + error.message,
      });
      logger.error("Database error in getAllUserReviews: " + error.message);
    } else {
      response.status(500).json({ error: "An unexpected error occurred." });
      logger.error(error);
    }
  }
}

/**
 * Handles DELETE request to delete a specific user's review from the database.
 * The review is identified by the gameId and the user's username from the request body.
 * Sends a response indicating success or failure.
 *
 * @param {Request} request - The HTTP request object containing the gameId and username in the request body.
 * @param {Response} response - The HTTP response object to send the results.
 *
 * @throws {InvalidInputError} - If the gameId or the username is invalid an error will be thrown.
 * @throws {DatabaseError} - If there are database issues.
 * @throws {Error} - For unexpected errors.
 *
 * @returns {Promise<void>} - The function returns a promise that resolves when the response has been sent.
 */
router.delete("/", deleteReview);
async function deleteReview(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  try {
    const { gameId, username } = request.body;
    const deleted: model.Review | null = await model.DeleteReview(
      gameId,
      username
    );

    if (deleted === null) {
      response.status(400).json({ errorMessage: "Review not found" });
      return;
    }
    response.status(200).json(deleted);
    logger.info("Successfully deleted the review: " + deleted);
  } catch (error: unknown) {
    if (error instanceof InvalidInputError) {
      response.status(400);
      response.send({
        errorMessage:
          "Validation error trying to delete a review: " + error.message,
      });
      logger.error("Error: Invalid inputs for DeleteReview: " + error);
    } else if (error instanceof DatabaseError) {
      response.status(500);
      response.send({
        errorMessage:
          "System error trying to delete a review: " + error.message,
      });
      logger.error("Error: database error in delete a review: " + error);
    } else {
      response.status(500);
      response.send("An unexpected error occurred");
      logger.error(error);
    }
  }
}

/**
 * Handles PUT request to update a specific user's review in the database.
 * The review is identified by the gameId and username from the request body.
 * The request body contains the new review information with the description and rating.
 * If the review is successfully updated, a success message is returned with the updated review data.
 *
 * @param {Request} request - The HTTP request object which contains the gameId, username, description and rating in the request body.
 * @param {Response} response - The HTTP response object to send the result of the update review.
 *
 * @throws {InvalidInputError} - If the input values are invalid it will throw an error.
 * @throws {DatabaseError} - If there are issues with the database a database error will be thrown.
 * @throws {Error} - For unexpected errors.
 *
 * @returns {Promise<void>} - The function returns a promise that resolves when the response has been sent.
 */
router.put("/", updateReview);
async function updateReview(
  request: Request,
  response: Response
): Promise<void> {
  const authenticatedSession = authenticateUser(request);
  if (!authenticatedSession) {
    response.sendStatus(401); // Unauthorized access
    return;
  }
  try {
    const { gameId, username, description, rating } = request.body;
    const updated: model.Review | null = await model.UpdateReview(
      gameId,
      username,
      description,
      rating
    );

    if (updated === null) {
      response.status(400).json({ errorMessage: "Review not found" });
      return;
    }
    response.status(200).json(updated);
    logger.info("Successfully updated the review: " + updated);
  } catch (error: unknown) {
    if (error instanceof InvalidInputError) {
      response.status(400);
      response.send({
        errorMessage:
          "Validation error trying to update review: " + error.message,
      });
      logger.error("Error: Invalid inputs for updateGame: " + error);
    } else if (error instanceof DatabaseError) {
      response.status(500);
      response.send({
        errorMessage:
          "System error trying to update a review: " + error.message,
      });
      logger.error("Error: database error in update review: " + error);
    } else {
      response.status(500);
      response.send("An unexpected error occurred");
      logger.error(error);
    }
  }
}

/**
 * Handles GET request to retrieve a specific user's review for a game from the database by its gameId and username.
 * If the review is found it sends a response with the review details and a success message.
 *
 * @param {Request} request - The HTTP request object which contains the gameId and username in the body.
 * @param {Response} response - The HTTP response object that will send the review details if found or error messages if any issues occur.
 *
 * @throws {InvalidInputError} - If the input values are invalid an InvalidInputError is thrown.
 * @throws {DatabaseError} - If there are issues with the database a DatabaseError is thrown.
 * @throws {Error} - If unexpected error occurs.
 *
 * @returns {Promise<void>} - The function returns a promise that resolves when the response has been sent.
 */
router.get(
  "/user-review",
  async function getReview(
    request: Request,
    response: Response
  ): Promise<void> {
    const authenticatedSession = authenticateUser(request);
    if (!authenticatedSession) {
      response.sendStatus(401); // Unauthorized access
      return;
    }
    try {
      // IMPORTANT: Get parameters from request.query for GET requests
      const { gameId, username } = request.query;

      // Type assertion to ensure gameId and username are strings for your model
      const gameIdString = gameId as string;
      const usernameString = username as string;

      // Basic validation to ensure parameters are present
      if (!gameIdString || !usernameString) {
        response.status(400).json({
          error: "Missing 'gameId' or 'username' in query parameters.",
        });
        logger.error(
          "Error: Missing query parameters for getReviewByUserAndGame."
        );
        return;
      }

      const result: model.Review | null = await model.ReadSingleReview(
        gameIdString,
        usernameString
      );

      if (result === null) {
        // Return 404 Not Found if the specific review doesn't exist.
        // This is more semantically correct than 400 Bad Request for "not found".
        response
          .status(404)
          .json({ error: "Review not found for this user and game." });
        logger.info(
          `No review found for user: ${usernameString} and gameId: ${gameIdString}.`
        );
        return;
      }

      // If review is found, send back the review data
      response.status(200).json({
        gameId: result.gameId,
        reviewerUsername: result.reviewerUsername,
        description: result.description,
        rating: result.rating,
      });

      logger.info("Successfully got user's review.");
    } catch (error: unknown) {
      // Your existing error handling
      if (error instanceof InvalidInputError) {
        response.status(400);
        response.send({
          errorMessage:
            "Validation error trying to get user's review: " + error.message,
        });
        logger.error(
          "Error: Invalid inputs for get read single review: " + error
        );
      } else if (error instanceof DatabaseError) {
        response.status(500);
        response.send({
          errorMessage:
            "System error trying to get user's review: " + error.message,
        });
        logger.error("Error: database error in read single review: " + error);
      } else {
        response.status(500);
        response.send("An unexpected error occurred");
        logger.error(error);
      }
    }
  }
);

/**
 * Handles GET request to retrieve the average rating and total review count for a specific game.
 *
 * The game is identified by an id which is passed as a route parameter.
 * It will send a response with the average rating and the number of reviews for the game.
 *
 * @param {Request} request - The HTTP request object which contains the gameId in the route parameter.
 * @param {Response} response - The HTTP response object used to send the average rating, review count and error messages.
 *
 * @throws {InvalidInputError} - If theres an invalid input an error will be thrown.
 * @throws {DatabaseError} - If a database error occurs a database error will be thrown.
 * @throws {Error} - For unexpected errors that may occur.
 *
 * @returns {Promise<void>} - Returns a promise that resolves after sending the response.
 */
router.get("/average/:id", getAverageGameRating);
async function getAverageGameRating(
  request: Request,
  response: Response
): Promise<void> {
  authenticateUser(request);
  try {
    const gameId = new ObjectId(request.params.id);

    const result = await model.GetAverageRatingAndCount(gameId);

    response.status(200).json({
      averageRating: result.average,
      reviewCount: result.count,
    });

    logger.info("Successfully got average rating.");
  } catch (error: unknown) {
    if (error instanceof InvalidInputError) {
      response.status(400);
      response.send({
        errorMessage:
          "Validation error trying to get the average rating: " + error.message,
      });
      logger.error("Error retrieving average rating: " + error);
    } else if (error instanceof DatabaseError) {
      response.status(500);
      response.send({
        errorMessage:
          "System error trying to get the average rating: " + error.message,
      });
      logger.error("Error: database error in get Average rating: " + error);
    } else {
      response.status(500).json({ error: "An unexpected error occurred" });
      logger.error(error);
    }
  }
}

export { router, routeRoot };
