import app from "../app.js";
import supertest from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import * as model from "../models/GenreModel.js";
import { vi } from "vitest";
import { User } from "../models/UserModel.js";
import { createSession } from "../controllers/session.js";

/**
 * Supertest instance for sending HTTP requests in tests
 */
const testRequest = supertest(app);
vi.setConfig({ testTimeout: 10000 });

const urlGenres = "/genres";

let mongod: MongoMemoryServer;
let testSessionId: string;

beforeEach(async () => {
  try {
    mongod = await MongoMemoryServer.create();
    console.log("Mock Database started");

    const url = mongod.getUri();
    await model.Initialize("Genre", true, url);
    await model.genresCol?.insertOne({ name: "Action" });

    // Mock user session
    const fakeUser: User = {
      username: "testuser69",
      // Use null or undefined if string isn't available in test env
      pfp: null as unknown as string,
    };

    testSessionId = createSession(fakeUser, true, 2);
  } catch (err) {
    console.error("Error during beforeEach setup:", err);
  }
});

afterEach(async () => {
  try {
    if (mongod) {
      await mongod.stop();
      console.log("Mock Database stopped");
    } else {
      console.warn("mongod is undefined in afterEach");
    }
  } catch (err) {
    console.error("Error during afterEach teardown:", err);
  }
});

/**
 * @test POST /genres
 * @summary Successfully adds a valid genre
 * @expected Status 200 and the genre exists in DB
 */
test("POST /genres - success", async () => {
  const addGenre = { name: "TestGenre" };
  const response = await testRequest
    .post(urlGenres)
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send(addGenre);

  expect(response.status).toBe(200);
  expect(response.body).toEqual(expect.objectContaining(addGenre));

  const genreDb = await model.genresCol?.findOne({ name: "TestGenre" });
  expect(genreDb).not.toBeNull();
  expect(genreDb?.name).toBe("TestGenre");
});

/**
 * @test POST /genres
 * @summary Fails to add an invalid genre with an empty name
 * @expected Status 400 and genre should not exist in DB
 */
test("POST /genres - failure due to invalid data", async () => {
  const invalidGenre = { name: "" };
  const response = await testRequest
    .post(urlGenres)
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send(invalidGenre);

  expect(response.status).toBe(400);
  expect(response.text).toContain("Provided genre is invalid.");

  const genreDb = await model.genresCol?.findOne({ name: "" });
  expect(genreDb).toBeNull();
});

/**
 * @test GET /genres/:name
 * @summary Retrieves an existing genre
 * @expected Status 200 and correct genre data
 */
test("GET /genres/:name - success", async () => {
  const response = await testRequest
    .get(`${urlGenres}/Action`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(response.body.name).toBe("Action");
});

/**
 * @test GET /genres/:name
 * @summary Fails to retrieve a non-existing genre
 * @expected Status 400 and appropriate error message
 */
test("GET /genres/:name - failure when genre not found", async () => {
  const response = await testRequest
    .get(`${urlGenres}/NoneExistingGenre`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);
  expect(response.text).toContain(
    "Invalid input data: Can't find the genre named NoneExistingGenre"
  );
});

/**
 * @test GET /genres
 * @summary Retrieves all genres in the collection
 * @expected Status 200 and array length > 0
 */
test("GET /genres - success", async () => {
  await model.genresCol?.insertOne({ name: "Adventure" });

  const response = await testRequest
    .get(urlGenres)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(Array.isArray(response.body)).toBe(true);
  expect(response.body.length).toBeGreaterThan(0);
});

/**
 * @test PUT /genres/:name
 * @summary Updates an existing genre's name
 * @expected Status 200 and genre name is updated in DB
 */
test("PUT /genres/:name - success", async () => {
  const updateData = { name: "Adventure" };
  const response = await testRequest
    .put(`${urlGenres}/Action`)
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send(updateData);

  expect(response.status).toBe(200);
  expect(response.body.name).toBe("Adventure");

  const updatedGenre = await model.genresCol?.findOne({ name: "Adventure" });
  expect(updatedGenre).not.toBeNull();
  expect(updatedGenre?.name).toBe("Adventure");
});

/**
 * @test PUT /genres/:name
 * @summary Fails to update a non-existing genre
 * @expected Status 400 and error message; DB remains unchanged
 */
test("PUT /genres/:name - failure when genre not found", async () => {
  const updateData = { name: "NonExistingGenre" };
  const response = await testRequest
    .put(`${urlGenres}/${updateData.name}`)
    .set("Cookie", [`sessionId=${testSessionId}`])
    .send(updateData);

  expect(response.status).toBe(400);
  expect(response.text).toContain(
    "Invalid input data: Nothing modified, the name might not be in the database."
  );

  const updatedGenre = await model.genresCol?.findOne({
    name: "NonExistingGenre",
  });
  expect(updatedGenre).toBeNull();
});

/**
 * @test DELETE /genres/:name
 * @summary Deletes an existing genre
 * @expected Status 200 and genre is removed from DB
 */
test("DELETE /genres/:name - success", async () => {
  const response = await testRequest
    .delete(`${urlGenres}/Action`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(200);
  expect(response.body).toEqual(expect.objectContaining({ name: "Action" }));

  const genreInDb = await model.genresCol?.findOne({ name: "Action" });
  expect(genreInDb).toBeNull();
});

/**
 * @test DELETE /genres/:name
 * @summary Fails to delete a genre that doesn't exist
 * @expected Status 400 and genre still does not exist in DB
 */
test("DELETE /genres/:name - failure when genre not found", async () => {
  const response = await testRequest
    .delete(`${urlGenres}/NonExistingGenre`)
    .set("Cookie", [`sessionId=${testSessionId}`]);

  expect(response.status).toBe(400);

  const genreInDb = await model.genresCol?.findOne({
    name: "NonExistingGenre",
  });
  expect(genreInDb).toBeNull();
});
