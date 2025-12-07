interface Review {
  description: string;
  rating: number;
  gameId: ObjectId;
  reviewerUsername: string;
}

const dbName = "FairGames_db";
const collectionName = "Reviews";
const defaultURL = `${process.env.URL_PRE}${process.env.MONGODB_PWD}${process.env.URL_POST}`;

import { MongoError, Db, MongoClient, Collection, ObjectId } from "mongodb";
import { InvalidInputError } from "./InvalidInputError.js";
import { DatabaseError } from "./DatabaseError.js";
import { ValidateReview } from "./Validator.js";
import logger from "../logger.js";

let client: MongoClient;
let db: Db;
let reviewCol: Collection<Review> | undefined;

async function Initialize(
  database: string = dbName,
  resetFlag: boolean,
  url: string = defaultURL
): Promise<void> {
  try {
    client = new MongoClient(url);
    await client.connect();
    console.log("Connected to MongoDb (Review)");

    db = client.db(database);

    let collectionCursor = db.listCollections({ name: collectionName });
    let collectionArray = await collectionCursor.toArray();
    if (resetFlag && collectionArray.length > 0) {
      let result = await db.collection(collectionName).drop();
      if (!result) {
        throw new DatabaseError("Didn't delete anything, for some reason.");
      }
    }
    if (collectionArray.length == 0) {
      const collation = { locale: "en", strength: 1 };
      await db.createCollection(collectionName, { collation: collation });
    }
    reviewCol = db.collection<Review>(collectionName);
  } catch (err: unknown) {
    if (err instanceof MongoError) {
      throw new DatabaseError(`MongoDB connection failed:\n${err}`);
    } else {
      throw new DatabaseError(`Unexpected error:\n${err}`);
    }
  }
}

async function Close() {
  try {
    await client.close();
    console.log("MongoDb connection closed");
  } catch (err: unknown) {
    if (err instanceof Error) console.error(err.message);
    else console.error("Unknown error while closing the connection", err);
  }
}

/**
 * Adds a new review to the database for a specific game with the user's username.
 * Validates the review before inserting it into the database.
 * If validation fails it will throw an InvalidInputError.
 *
 * @param {string} description - The review text written by the user.
 * @param {number} rating - The rating score given to the game.
 * @param {string} gameId - The string representation of the MongoDB ObjectId for the reviewed game.
 * @param {string} reviewerUsername - The username of the user submitting the review.
 *
 * @throws {InvalidInputError} - Thrown if the review fails validation checks.
 * @throws {DatabaseError} - Thrown if an unexpected error occurs during database insertion.
 *
 * @returns {Promise<Review>} - A promise that resolves to the review object after it has been inserted.
 */
async function AddReview(
  description: string,
  rating: number,
  gameId: string | null,
  reviewerUsername: string
): Promise<Review> {
  try {
    if (gameId == null) throw new InvalidInputError("Invalid GameId");

    const _gameId = new ObjectId(gameId);

    if (
      !(await ValidateReview(description, rating, _gameId, reviewerUsername))
    ) {
      throw new InvalidInputError("Invalid review");
    }

    const existingReview = await reviewCol?.findOne({
      gameId: _gameId,
      reviewerUsername,
    });

    if (existingReview) {
      throw new InvalidInputError(
        "You have already submitted a review for this game."
      );
    }

    const tempReview: Review = {
      description: description ?? "",
      rating: rating ?? -1,
      gameId: _gameId,
      reviewerUsername,
    };

    await reviewCol?.insertOne(tempReview);
    return tempReview;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError) {
      throw err;
    } else {
      throw new DatabaseError(`This isn't supposed to happen:\n${err}`);
    }
  }
}

/**
 * Gets a single review for a specific game by a user from the database.
 * Converts the provided gameId string into an ObjectId and queries the collection
 * for a review matching both the gameId and the reviewerUsername.
 *
 * @param {string} gameId - The string representation of the MongoDB ObjectId of the game.
 * @param {string} reviewerUsername - The username of the user.
 *
 * @throws {DatabaseError} - Thrown if a database error occurs.
 * @throws {InvalidInputError} - Thrown if user enters an invalid input.
 *
 * @returns {Promise<Review>} - A promise that resolves to the found review object.
 */
async function ReadSingleReview(
  gameId: string,
  reviewerUsername: string
): Promise<Review> {
  let result;
  try {
    const _gameId = new ObjectId(gameId);

    result = await reviewCol?.findOne<Review>({
      gameId: _gameId,
      reviewerUsername: reviewerUsername,
    });
  } catch (err: unknown) {
    throw new DatabaseError(`A database error has occurred:\n${err}`);
  }
  if (!result) {
    throw new InvalidInputError(
      `Can't find the review for game ${gameId} by user ${reviewerUsername}`
    );
  }
  return result;
}

/**
 * Updates an existing review in the database for a specific game.
 * Validates the updated review data before making the update. If the update
 * is successful it returns the updated review object.
 *
 * @param {string} gameId - The string representation of the MongoDB ObjectId of the game.
 * @param {string} reviewerUsername - The username of the user.
 * @param {string} description - The updated description for the review.
 * @param {number} rating - The updated rating for the review.
 *
 * @throws {InvalidInputError} - If the review has invalid inputs.
 * @throws {Error} - If an unexpected error occurs.
 *
 * @returns {Promise<Review>} - A promise that resolves to the updated review object.
 */
async function UpdateReview(
  gameId: string,
  reviewerUsername: string,
  description: string,
  rating: number
): Promise<Review> {
  try {
    const _gameId = new ObjectId(gameId);

    if (!ValidateReview(description, rating, _gameId, reviewerUsername)) {
      throw new InvalidInputError("Invalid review");
    }

    let result = await reviewCol?.updateOne(
      { gameId: _gameId, reviewerUsername: reviewerUsername }, //find the review by game ID and username
      {
        $set: {
          //updates
          description: description,
          rating: rating,
          gameId: _gameId,
          reviewerUsername: reviewerUsername,
        },
      }
    );
    if (result?.modifiedCount != 1) {
      //if failed to update
      throw new InvalidInputError("Error: Nothing modified.");
    }

    let resultUser: Review = {
      description: description,
      rating: rating,
      gameId: _gameId,
      reviewerUsername: reviewerUsername,
    };

    return resultUser;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    } else {
      throw new Error(`An unexpected error has occurred:\n${err}`);
    }
  }
}

/**
 * Deletes a review for a specific game that a user wrote from the database.
 *
 * Deletes a review using the gameId and reviewer username.
 *
 * @param {string} gameId - The game id that will be deleted.
 * @param {string} reviewerUsername - The username of the reviewer who's review will be deleted.
 *
 * @returns {Promise<Review>} - A promise that resolves to the deleted Review object.
 * @throws {InvalidInputError} -If no review is found an InvalidInputError is thrown.
 * @throws {Error} - If an unexpected error occurs.
 */
async function DeleteReview(
  gameId: string,
  reviewerUsername: string
): Promise<Review> {
  try {
    let backup = await ReadSingleReview(gameId, reviewerUsername);
    const _gameId = new ObjectId(gameId);

    await reviewCol?.deleteOne({
      gameId: _gameId,
      reviewerUsername: reviewerUsername,
    });
    return backup;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    } else {
      throw new Error(`An unexpected error has occurred:\n${err}`);
    }
  }
}

/**
 * Gets all reviews for a specific game from the database.
 *
 * Finds all reviews that match the gameId.
 * Converts the cursor result to an array and returns it.
 *
 * @param {ObjectId} gameId - The ObjectId of the game to retrieve reviews.
 *
 * @returns {Promise<Review[]>} - A promise that resolves to an array of Review objects for the given game. Will return an empty array if no reviews are found.
 *
 * @throws {DatabaseError} - If a database error occurs it will throw an error.
 */
async function readAllReviews(gameId: ObjectId): Promise<Review[]> {
  try {
    const cursor = await reviewCol?.find<Review>({ gameId: gameId });
    const allGames: Review[] = (await cursor?.toArray()) || [];
    logger.info("Successfully read all reviews.");
    return allGames;
  } catch (error) {
    if (error instanceof Error) {
      logger.info(error.message);
      throw new DatabaseError(error.message);
    } else {
      logger.info(String(error));
      throw new DatabaseError(String(error));
    }
  }
}

/**
 * Gets all reviews by a specific user from the database.
 *
 * @param {string} username - The username whose reviews to retrieve.
 * @returns {Promise<Review[]>} - Array of Review objects.
 *
 * @throws {DatabaseError} - If a database error occurs.
 */
async function readAllReviewsByUser(username: string): Promise<Review[]> {
  try {
    const cursor = await reviewCol?.find<Review>({
      reviewerUsername: username,
    });
    const reviews: Review[] = (await cursor?.toArray()) || [];
    logger.info(
      `Successfully read ${reviews.length} reviews for user ${username}.`
    );
    return reviews;
  } catch (error) {
    logger.error("Database error in readAllReviewsByUser: " + error);
    throw new DatabaseError(
      error instanceof Error ? error.message : String(error)
    );
  }
}

/**
 * Gets the average rating and total review count for a specific game from the database.
 * Matches all reviews to the wanted game Id and calculates the average rating and total number of reviews.
 *
 * @param {ObjectId} gameId - The ObjectId of the game to calculate the average rating and review count for.
 *
 * @returns {Promise<{ average: number; count: number }>} - A promise that resolves to an object.
 *
 * @throws {InvalidInputError} - If no reviews are found for the given game id.
 * @throws {DatabaseError} - If there is database errors it will throw an error.
 */
async function GetAverageRatingAndCount(
  gameId: ObjectId
): Promise<{ average: number; count: number }> {
  try {
    if (!reviewCol)
      throw new DatabaseError("Review collection not initialized");

    const result = await reviewCol
      .aggregate<{ average: number; count: number }>([
        { $match: { gameId: gameId } }, //find the gameid that matches
        {
          $group: {
            //group by gameId and calculate average rating and review count
            _id: "$gameId",
            average: { $avg: { $toDouble: "$rating" } }, //convert rating to double
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    if (result.length === 0) {
      throw new InvalidInputError("No reviews found for gameId.");
    }

    return result[0];
  } catch (err: unknown) {
    if (err instanceof InvalidInputError || err instanceof DatabaseError)
      throw err;
    throw new DatabaseError("Failed to get average and count.");
  }
}

export {
  Review,
  Initialize,
  Close,
  AddReview,
  UpdateReview,
  DeleteReview,
  ReadSingleReview,
  readAllReviews,
  GetAverageRatingAndCount,
  readAllReviewsByUser,
};
