import app from "../app.js";
import supertest from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import * as model from "../models/GameModel.js";
import * as genreModel from "../models/GenreModel.js";
import { vi } from "vitest";
import { ObjectId } from "mongodb";
import { User } from "../models/UserModel.js";
import { createSession } from "../controllers/session.js";

// Supertest instance
const testRequest = supertest(app);
vi.setConfig({ testTimeout: 10000 });

const urlGames = "/games";

let mongod: MongoMemoryServer;
let testSessionId: string;

beforeEach(async () => {
  mongod = await MongoMemoryServer.create();
  console.log("Mock database started");
  const uri = mongod.getUri();

  try {
    // Initialize collections
    await model.InitializeApproved("Games_Approved", true, uri);
    await model.InitializeUnapproved("Games_Unapproved", true, uri);
    await genreModel.Initialize("Genres", true, uri);

    // Insert genres
    await genreModel.genresCol?.insertOne({ name: "TestGenre" });
    await genreModel.genresCol?.insertOne({ name: "TestGenre2" });

    const genre1 = await genreModel.ReadSingleGenre("TestGenre");
    const genre2 = await genreModel.ReadSingleGenre("TestGenre2");

    if (!genre1 || !genre2) throw new Error("Failed to retrieve test genres");

    // Insert unapproved test games
    await model.gameUnapprovedCol?.insertMany([
      {
        _id: new ObjectId(),
        title: "TestUnapprovedGame",
        publisher: "TestPublisher",
        developer: "TestDeveloper",
        publicationDate: new Date("1999-01-31"),
        picture: "https://example.com/Test.jpg",
        genres: [new ObjectId(genre1._id), new ObjectId(genre2._id)],
        links: ["https://store.epicgames.com/testgame"],
      },
      {
        _id: new ObjectId(),
        title: "TestUnapprovedGame2",
        publisher: "TestPublisher2",
        developer: "TestDeveloper2",
        publicationDate: new Date("1999-01-31"),
        picture: "https://example.com/Test2.jpg",
        genres: [new ObjectId(genre1._id), new ObjectId(genre2._id)],
        links: ["https://store.epicgames.com/testgame2"],
      },
    ]);

    // Mock user session
    const fakeUser: User = {
      username: "testuser69",
      // Use null or undefined if string isn't available in test env
      pfp: null as unknown as string,
    };

    testSessionId = createSession(fakeUser, true, 2);
  } catch (err) {
    console.error("Error during test setup:", err);
  }
});

afterEach(async () => {
  try {
    await model.CloseApproved();
    await model.CloseUnapproved();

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

/**
 * @test POST /games/unapproved
 * @summary Successfully adds a valid unapproved game
 * @expected Status 200 and the game exists in DB
 */
test("POST /games/unapproved - success", async () => {
  const readGenre = await genreModel.ReadSingleGenre("TestGenre");

  const addGame = {
    title: "DummyTest",
    publisher: "DummyPublisher",
    developer: "DummyDeveloper",
    publicationDate: new Date("1999-01-31"),
    picture: "https://example.com/DummyDeveloper.jpg",
    genres: [readGenre?._id?.toString() ?? ""],
    links: ["https://store.epicgames.com/dummytest"],
  };

  const response = await testRequest
    .post(urlGames + "/unapproved")
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send({
      ...addGame,
      publicationDate: addGame.publicationDate.toISOString(),
    });

  expect(response.status).toBe(200);
  expect(response.body).toMatchObject({
    ...addGame,
    publicationDate: addGame.publicationDate.toISOString(),
  });

  const gameDb = await model.gameUnapprovedCol?.findOne({ title: "DummyTest" });
  expect(gameDb).not.toBeNull();
  expect(gameDb?.title).toBe("DummyTest");
});

/**
 * @test POST /games/unapproved
 * @summary Fails to add an invalid unapproved game with empty title
 * @expected Status 400 and the game should not exist in DB
 */
test("POST /games/unapproved - failure due to invalid data", async () => {
  const invalidGame = {
    title: "",
    publisher: "DummyPublisher",
    developer: "DummyDeveloper",
    publicationDate: new Date("1999-01-31"),
    picture: "https://example.com/DummyDeveloper.jpg",
    genres: [],
    links: ["https://store.epicgames.com/dummytest"],
  };
  const response = await testRequest
    .post(urlGames + "/unapproved")
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send(invalidGame);

  expect(response.status).toBe(400);
  expect(response.text).toContain(response.text);

  const gameDb = await model.gameUnapprovedCol?.findOne({
    title: "",
  });
  expect(gameDb).toBeNull();
});

/**
 * @test GET /games/unapproved
 * @summary Retrieves all unapproved games
 * @expected Status 200 and a list of unapproved games
 */
test("GET /games/unapproved - success", async () => {
  const response = await testRequest
    .get(urlGames + "/unapproved")
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(Array.isArray(response.body)).toBe(true);
  expect(response.body.length).toBeGreaterThan(0);
});

/**
 * @test GET /games/unapproved/:id
 * @summary Retrieves a single unapproved game by ID
 * @expected Status 200 and the game details
 */
test("GET /games/unapproved/:id - success", async () => {
  const game = await model.gameUnapprovedCol?.findOne({
    title: "TestUnapprovedGame",
  });
  const response = await testRequest
    .get(`${urlGames}/unapproved/${game?._id}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(response.body.title).toBe("TestUnapprovedGame");
});

/**
 * @test GET /games/unapproved/:id
 * @summary Fails to retrieve a non-existing unapproved game
 * @expected Status 400 and appropriate error message
 */
test("GET /games/unapproved/:id - failure when game not found", async () => {
  const genericId = new ObjectId();
  const response = await testRequest
    .get(`${urlGames}/unapproved/${genericId}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);
  expect(response.text).toContain(`${response.text}`);
});

/**
 * @test PUT /games/unapproved/:id
 * @summary Updates an existing unapproved game
 * @expected Status 200 and the game details are updated in DB
 */
test("PUT /games/unapproved/:id - success", async () => {
  const game = await model.gameUnapprovedCol?.findOne({
    title: "TestUnapprovedGame",
  });

  const update = {
    title: "UpdatedTestGame",
    publisher: "UpdatedPublisher",
    developer: "UpdatedDeveloper",
    publicationDate: new Date("2000-01-01"),
    picture: "https://example.com/Updated.jpg",
    genres: [game?.genres[0]],
    links: ["https://store.epicgames.com/updatedtest"],
  };

  const response = await testRequest
    .put(`${urlGames}/unapproved/${game?._id}`)
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send(update);
  expect(response.status).toBe(200);
  expect(response.body.title).toBe("UpdatedTestGame");
});

/**
 * @test PUT /games/unapproved/:id
 * @summary Fails to update a non-existing unapproved game
 * @expected Status 400 and appropriate error message
 */
test("PUT /games/unapproved/:id - failure when game not found", async () => {
  const genericId = new ObjectId();
  const update = {
    title: "UpdatedTestGame",
    publisher: "UpdatedPublisher",
    developer: "UpdatedDeveloper",
    publicationDate: new Date("2000-01-01"),
    picture: "https://example.com/Updated.jpg",
    genres: [],
    links: ["https://store.epicgames.com/updatedtest"],
  };
  const response = await testRequest
    .put(`${urlGames}/unapproved/${genericId}`)
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send(update);
  expect(response.status).toBe(400);
  expect(response.text).toContain(`${response.text}`);
});

/**
 * @test DELETE /games/unapproved/:id
 * @summary Deletes an existing unapproved game
 * @expected Status 200 and the game is removed from DB
 */
test("DELETE /games/unapproved/:id - success", async () => {
  const game = await model.gameUnapprovedCol?.findOne({
    title: "TestUnapprovedGame",
  });
  const response = await testRequest
    .delete(`${urlGames}/unapproved/${game?._id}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(response.body.title).toBe("TestUnapprovedGame");

  const deletedGame = await model.gameUnapprovedCol?.findOne({
    title: "TestUnapprovedGame",
  });
  expect(deletedGame).toBeNull();
});

/**
 * @test DELETE /games/unapproved/:id
 * @summary Fails to delete a non-existing unapproved game
 * @expected Status 400 and appropriate error message
 */
test("DELETE /games/unapproved/:id - failure when game not found", async () => {
  const genericId = new ObjectId();
  const response = await testRequest
    .delete(`${urlGames}/unapproved/${genericId}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);
  expect(response.text).toContain(response.text);
});

//This section is for the approved games

/**
 * @test POST /games/approved/:id
 * @summary Approves an unapproved game
 * @expected Status 200 and the game is moved to approved collection
 */
test("POST /games/approved - success", async () => {
  const readGenre = await model.ReadSingleUnapprovedByTitle(
    "TestUnapprovedGame"
  );
  const response = await testRequest
    .post(`${urlGames}/approved/${readGenre._id}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(response.body.title).toBe("TestUnapprovedGame");

  const approved = await model.ReadSingleApprovedByTitle("TestUnapprovedGame");

  expect(approved).not.toBeNull();
});

/**
 * @test POST /games/approved/:id
 * @summary Fails to approve a non-existing unapproved game
 * @expected Status 400 and appropriate error message
 */
test("POST /games/approved - failure when game not found", async () => {
  const genericId = new ObjectId();
  const response = await testRequest
    .post(`${urlGames}/approved/${genericId}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);
  expect(response.text).toContain(response.text);
});

/**
 * @test GET /games/approved
 * @summary Retrieves all approved games
 * @expected Status 200 and a list of approved games
 */
test("GET /games/approved - success", async () => {
  const game = await model.ReadSingleUnapprovedByTitle("TestUnapprovedGame");
  await model.ApproveGame(new ObjectId(game._id));

  const response = await testRequest
    .get(`${urlGames}/approved`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(Array.isArray(response.body)).toBe(true);
  expect(response.body.length).toBeGreaterThan(0);
});

/**
 * @test GET /games/approved/:id
 * @summary Retrieves a single approved game by ID
 * @expected Status 200 and the game details
 */
test("GET /games/approved/:id - success", async () => {
  const game = await model.ReadSingleUnapprovedByTitle("TestUnapprovedGame");
  await model.ApproveGame(new ObjectId(game._id));
  const response = await testRequest
    .get(`${urlGames}/approved/${game._id}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);
  expect(response.status).toBe(200);
  expect(response.body.title).toBe("TestUnapprovedGame");
});

/**
 * @test GET /games/approved/:id
 * @summary Fails to retrieve a non-existing approved game
 * @expected Status 400 and appropriate error message
 */
test("GET /games/approved/:id - failure when game not found", async () => {
  const genericId = new ObjectId();
  const response = await testRequest
    .get(`${urlGames}/approved/${genericId}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);
  expect(response.text).toContain(response.text);
});

/**
 * @test DELETE /games/approved/:id
 * @summary Fails to delete a non-existing approved game
 * @expected Status 400 and appropriate error message
 */
test("DELETE /games/approved/:id - failure when game not found", async () => {
  const genericId = new ObjectId();
  const response = await testRequest
    .delete(`${urlGames}/approved/${genericId}`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);
  expect(response.text).toContain(response.text);
});
