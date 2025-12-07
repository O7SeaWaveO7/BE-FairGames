import app from "../app.js";
import supertest from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import * as model from "../models/ReviewModel.js";
import { vi } from "vitest";
import { ObjectId } from "mongodb";
import * as UserModel from "../models/UserModel.js";
import { createSession } from "../controllers/session.js";
import * as gameModel from "../models/GameModel.js";
import * as genreModel from "../models/GenreModel.js";

/**
 * Supertest instance for sending HTTP requests in tests
 */
const testRequest = supertest(app);
vi.setConfig({ testTimeout: 10000 });

let mongod: MongoMemoryServer;
let testSessionId: string;
let testAdminSessionId: string;
let testGame: gameModel.Game;
let regularUserResult: UserModel.LoginResult;
let adminUserResult: UserModel.LoginResult;

beforeEach(async () => {
  mongod = await MongoMemoryServer.create();
  console.log("Mock database started");
  const uri = mongod.getUri();

  try {
    await model.Initialize("Review", false, uri);
    await gameModel.InitializeApproved("Games_Approved", true, uri);
    await gameModel.InitializeUnapproved("Games_Unapproved", true, uri);
    await genreModel.Initialize("Genres", true, uri);
    await UserModel.InitializeLogin("Logins", false, uri);
    await UserModel.InitializeUsers("Users", false, uri);

    // Insert genres
    await genreModel.AddGenre("TestGenre");
    await genreModel.AddGenre("TestGenre2");

    const genre1 = await genreModel.ReadSingleGenre("TestGenre");
    const genre2 = await genreModel.ReadSingleGenre("TestGenre2");

    if (!genre1 || !genre2) throw new Error("Failed to retrieve test genres");

    // Insert unapproved test games
    testGame = await gameModel.AddGameToUnapproved(
      "TestUnapprovedGame",
      "TestPublisher",
      "TestDeveloper",
      new Date("1999-01-31"),
      "https://example.com/Test.jpg",
      [new ObjectId(genre1._id), new ObjectId(genre2._id)],
      ["https://store.epicgames.com/testgame"]
    );

    if (testGame?._id) {
      await gameModel.ApproveGame(testGame._id);
    }

    // Create regular user
    regularUserResult = await UserModel.AddUser(
      "TestUser",
      null as unknown as string,
      "Password123!",
      false
    );
    testSessionId = createSession(
      regularUserResult.user,
      regularUserResult.isAdmin,
      2
    );

    // Create admin user
    adminUserResult = await UserModel.AddUser(
      "adminuser",
      null as unknown as string,
      "AdminPass123!",
      true
    );
    testAdminSessionId = createSession(
      adminUserResult.user,
      adminUserResult.isAdmin,
      2
    );
  } catch (err) {
    console.error("Error during test setup:", err);
  }
});

afterEach(async () => {
  try {
    await model.Close();
    await gameModel.CloseApproved();
    await gameModel.CloseUnapproved();
    await genreModel.Close();

    if (mongod) {
      await mongod.stop();
      console.log("Testing database stopped");
    } else {
      console.warn("mongod is undefined in afterEach");
    }
  } catch (err) {
    console.error("Error during teardown:", err);
  }
});

// /**
//  * Tests the POST /reviews endpoint for adding a new review.
//  * Verifies that an authenticated user can successfully add a review
//  * and the response contains the correct review details.
//  */
// test("POST /reviews - Can add review via API endpoint", async () => {
//   const reviewData = {
//     description: "Great game, highly recommend!",
//     rating: 5,
//     gameId: testGame._id,
//     username: "TestUser",
//   };

//   const response = await testRequest
//     .post("/reviews")
//     .set("Cookie", [`sessionId=${testSessionId}`])
//     .send(reviewData);

//   expect(response.status).toBe(200);
//   expect(response.body.description).toBe(reviewData.description);
//   expect(response.body.rating).toBe(reviewData.rating);
//   expect(response.body.username).toBe(reviewData.username);
// });

// /**
//  * Tests that the POST /reviews endpoint rejects requests without authentication.
//  * Verifies that the endpoint returns a 401 Unauthorized status code when
//  * no session ID is provided.
//  */
// test("POST /reviews - Should fail with 401 when unauthorized", async () => {
//   const reviewData = {
//     description: "Great game!",
//     rating: 4,
//     gameId: testGame._id,
//     username: "TestUser",
//   };

//   const response = await testRequest.post("/reviews").send(reviewData);

//   expect(response.status).toBe(401);
// });

// /**
//  * Tests that the POST /reviews endpoint validates input data.
//  * Verifies that the endpoint returns a 400 Bad Request status code
//  * when invalid review data is provided (empty description and rating over 5).
//  */
// test("POST /reviews - Should fail with 400 for invalid input", async () => {
//   const invalidReviewData = {
//     description: "",
//     rating: 6,
//     gameId: "681aeea90fa814b9e08c6f39",
//     username: "TestUser",
//   };

//   const response = await testRequest
//     .post("/reviews")
//     .set("Cookie", [`sessionId=${testSessionId}`])
//     .send(invalidReviewData);

//   expect(response.status).toBe(400);
// });

// /**
//  * Tests the GET /reviews/:id endpoint for retrieving all reviews for a specific game.
//  * Verifies that an authenticated user can successfully retrieve all reviews
//  * associated with a specific game ID.
//  */
// test("GET /reviews/:id - Should get all reviews for a game", async () => {
//   let gameId = testGame._id;
//   let user = regularUserResult.user.username;

//   // Add some reviews first
//   await model.AddReview("First review", 4, gameId?.toString() ?? null, user);

//   const response = await testRequest
//     .get(`/reviews/${gameId}`)
//     .set("Cookie", [`sessionId=${testSessionId}`]);

//   expect(response.status).toBe(200);
//   expect(Array.isArray(response.body)).toBe(true);
//   expect(response.body.length).toBe(1);
//   expect(
//     response.body.some((r: any) => r.reviewerUsername === "TestUser")
//   ).toBe(true);
// });

// /**
//  * Tests that the GET /reviews/:id endpoint requires authentication.
//  * Verifies that the endpoint returns a 401 Unauthorized status code
//  * when no session ID is provided.
//  */
// test("GET /reviews/:id - Should return 401 when unauthorized", async () => {
//   const gameId = "681aeea90fa814b9e08c6f39";

//   const response = await testRequest.get(`/reviews/${gameId}`);

//   expect(response.status).toBe(401);
// });

/**
 * Tests that the GET /reviews/:id endpoint validates the game ID.
 * Verifies that the endpoint returns a 400 Bad Request status code
 * when an invalid game ID format is provided.
 */
test("GET /reviews/:id - Should handle invalid game ID", async () => {
  const invalidGameId = "fdfafdf";

  const response = await testRequest
    .get(`/reviews/${invalidGameId}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);
});

// /**
//  * Tests the DELETE /reviews endpoint for deleting a review.
//  * Verifies that an admin user can successfully delete a review
//  * by providing the gameId and username.
//  */
// test("DELETE /reviews - Should delete a review with admin privileges", async () => {
//   const gameId = "681aeea90fa814b9e08c6f39";
//   const username = "userToDelete";

//   // Add a review first
//   await model.AddReview("Review to delete", 3, gameId, username);

//   const deleteResponse = await testRequest
//     .delete("/reviews")
//     .set("Cookie", [`sessionId=${testAdminSessionId}`])
//     .send({ gameId, username });

//   expect(deleteResponse.status).toBe(200);
//   expect(deleteResponse.body.reviewerUsername).toBe(username);
// });

// /**
//  * Tests that the DELETE /reviews endpoint enforces admin privileges.
//  * Verifies that the endpoint returns a 401 Unauthorized status code
//  * when a non-admin user attempts to delete a review.
//  */
// test("DELETE /reviews - Should return 401 for non-admin users", async () => {
//   const gameId = "681aeea90fa814b9e08c6f39";
//   const username = "TestUser";

//   const response = await testRequest
//     .delete("/reviews")
//     .set("Cookie", [`sessionId=${testSessionId}`])
//     .send({ gameId, username });

//   expect(response.status).toBe(401);
// });

// /**
//  * Tests that the DELETE /reviews endpoint requires authentication.
//  * Verifies that the endpoint returns a 401 Unauthorized status code
//  * when no session ID is provided.
//  */
// test("DELETE /reviews - Should return 401 when unauthorized", async () => {
//   const gameId = "681aeea90fa814b9e08c6f39";
//   const username = "TestUser";

//   const response = await testRequest
//     .delete("/reviews")
//     .send({ gameId, username });

//   expect(response.status).toBe(401);
// });

// /**
//  * Tests the PUT /reviews endpoint for updating a review.
//  * Verifies that an admin user can successfully update a review's
//  * description and rating by providing the gameId and username.
//  */
// test("PUT /reviews - Should update a review with admin privileges", async () => {
//   const gameId = testGame._id;
//   const user = adminUserResult.user.username;

//   // Add a review first
//   await model.AddReview(
//     "Original review",
//     3,
//     gameId?.toString() ?? null,
//     "TestUser"
//   );

//   const updateData = {
//     gameId,
//     user,
//     description: "Updated review content",
//     rating: 4,
//   };

//   const updateResponse = await testRequest
//     .put("/reviews")
//     .set("Cookie", [`sessionId=${testAdminSessionId}`])
//     .send(updateData);

//   expect(updateResponse.status).toBe(200);
//   expect(updateResponse.body.description).toBe(updateData.description);
//   expect(updateResponse.body.rating).toBe(updateData.rating);
// });

// /**
//  * Tests that the PUT /reviews endpoint enforces admin privileges.
//  * Verifies that the endpoint returns a 401 Unauthorized status code
//  * when a non-admin user attempts to update a review.
//  */
// test("PUT /reviews - Should return 401 for non-admin users", async () => {
//   const updateData = {
//     gameId: "681aeea90fa814b9e08c6f39",
//     username: "TestUser",
//     description: "Updated review",
//     rating: 4,
//   };

//   const response = await testRequest
//     .put("/reviews")
//     .set("Cookie", [`sessionId=${testSessionId}`])
//     .send(updateData);

//   expect(response.status).toBe(401);
// });

// /**
//  * Tests the GET /reviews endpoint for retrieving a single review.
//  * Verifies that the endpoint correctly returns a specific review
//  * when provided with a valid gameId and username.
//  */
// test("GET /reviews - Should get a single review", async () => {
//   const gameId = "681aeea90fa814b9e08c6f39";
//   const username = "singleReviewUser";
//   const description = "This is a single review test";
//   const rating = 5;

//   // Add a review first
//   await model.AddReview(description, rating, gameId, username);

//   const response = await testRequest
//     .get("/reviews")
//     .set("Cookie", [`sessionId=${testSessionId}`])
//     .send({ gameId, username });

//   expect(response.status).toBe(200);
//   expect(response.body.gameId).toBe(gameId);
//   expect(response.body.reviewerUsername).toBe(username);
//   expect(response.body.description).toBe(description);
//   expect(response.body.rating).toBe(rating);
// });

// /**
//  * Tests that the GET /reviews endpoint handles non-existent reviews.
//  * Verifies that the endpoint returns a 400 Bad Request status code
//  * when a review for the specified gameId and username doesn't exist.
//  */
// test("GET /reviews - Should return 400 for non-existent review", async () => {
//   const response = await testRequest
//     .get("/reviews")
//     .set("Cookie", [`sessionId=${testSessionId}`])
//     .send({
//       gameId: "581aeea90fa814b9e08c6f39", // Non-existent game ID
//       username: "nonExistentUser",
//     });

//   expect(response.status).toBe(400);
// });

// /**
//  * Tests the GET /reviews/average/:id endpoint for retrieving the average rating and count.
//  * Verifies that the endpoint correctly calculates and returns the average rating
//  * and total count of reviews for a specific game.
//  */
// test("GET /reviews/average/:id - Should get average rating and count", async () => {
//   const gameId = "681aeea90fa814b9e08c6f39";

//   // Add reviews with different ratings
//   await model.AddReview("First review", 5, gameId, "user1");
//   await model.AddReview("Second review", 3, gameId, "user2");
//   await model.AddReview("Third review", 4, gameId, "user3");

//   const response = await testRequest.get(`/reviews/average/${gameId}`);

//   expect(response.status).toBe(200);
//   expect(response.body.averageRating).toBe(4); // (5+3+4)/3 = 4
//   expect(response.body.reviewCount).toBe(3);
// });

// /**
//  * Tests that the GET /reviews/average/:id endpoint handles games with no reviews.
//  * Verifies that the endpoint returns appropriate values when a game has no reviews.
//  */
// test("GET /reviews/average/:id - Should handle game with no reviews", async () => {
//   const noReviewsGameId = "581aeea90fa814b9e08c6f39";

//   const response = await testRequest.get(`/reviews/average/${noReviewsGameId}`);

//   expect(response.status).toBe(200);
//   // Either averageRating is 0 or null, depending on implementation
//   expect(response.body.reviewCount).toBe(0);
// });
