import { MongoMemoryServer } from "mongodb-memory-server";
import { vi } from "vitest";
import * as model from "../models/UserModel.js";
import * as bcrypt from "bcrypt";

let mongod: MongoMemoryServer;

beforeEach(async () => {
  mongod = await MongoMemoryServer.create();
  console.log("Mongo testing mock database initialized.");
  const url = mongod.getUri();

  try {
    await model.InitializeUsers("TestUsers", true, url);
    await model.InitializeLogin("TestLogins", true, url);
  } catch (err: unknown) {
    if (err instanceof Error) {
      console.error("Error during initialization:", err.message);
    } else {
      console.error("Unrecognized error during initialization:", err);
    }
  }
});

afterEach(async () => {
  try {
    await model.CloseLogin();
    await model.CloseUsers();

    if (mongod) {
      await mongod.stop();
      console.log("Testing database stopped.");
    } else {
      console.warn("mongod instance was undefined in afterEach");
    }
  } catch (err) {
    console.error("Error during teardown:", err);
  }
});

vi.setConfig({ testTimeout: 10000 });

async function getCollectionLogin(): Promise<model.LoginData[]> {
  const cursor = (await model.getLoginsCollection()).find();
  const result = await cursor.toArray();
  return result;
}

async function getCollectionUsers(): Promise<model.User[]> {
  const cursor = (await model.getUsersCollection()).find();
  const result = await cursor.toArray();
  return result;
}

let testUser: model.User = {
  username: "testUser",
  pfp: {} as string,
};

let testLogin: model.LoginData = {
  username: "testUser",
  password: "ValidPass123!",
  isAdmin: true,
};

test("AddUser - success", async () => {
  const newUser = await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  expect(newUser.user.username).toBe(testUser.username);
  expect(newUser.user.pfp).toBe(testUser.pfp);
  expect(newUser.isAdmin).toBe(testLogin.isAdmin);

  const userDb = await getCollectionUsers();
  expect(userDb).not.toBeNull();
  expect(userDb[0].username).toBe(testUser.username);
  expect(userDb[0].pfp).toEqual(testUser.pfp);

  const loginDb = await getCollectionLogin();
  expect(loginDb).not.toBeNull();
  expect(loginDb[0].username).toBe(testLogin.username);
  expect(await bcrypt.compare(testLogin.password, loginDb[0].password)).toBe(
    true
  ); // Password should be hashed
  expect(loginDb[0].isAdmin).toBe(testLogin.isAdmin);
});

test("AddUser - Invalid password", async () => {
  await expect(
    model.AddUser(testUser.username, testUser.pfp, "short", testLogin.isAdmin)
  ).rejects.toThrow();
});

test("AddUser - Username taken", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );
  await expect(
    model.AddUser(
      testUser.username,
      testUser.pfp,
      testLogin.password,
      testLogin.isAdmin
    )
  ).rejects.toThrow();
});

test("AddUser - Blank username", async () => {
  await expect(
    model.AddUser("", testUser.pfp, testLogin.password, testLogin.isAdmin)
  ).rejects.toThrow("Blank username");
});

// Assuming that AddUser is working correctly, see test above

test("UpdatePFP - success", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  const newPFP = {} as string;
  const updatedUser = await model.UpdatePFP(testUser.username, newPFP);

  expect(updatedUser.username).toBe(testUser.username);
  expect(updatedUser.pfp).toEqual(newPFP);

  const userDb = await getCollectionUsers();
  expect(userDb).not.toBeNull();
  expect(userDb[0].username).toBe(testUser.username);
  expect(userDb[0].pfp).toEqual(newPFP);
});

test("UpdatePFP - Username not found", async () => {
  const newPFP = {} as string;
  await expect(model.UpdatePFP("nonExistentUser", newPFP)).rejects.toThrow();
});

test("UpdatePasswordAndCredentials - success", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  const updatedUser = await model.UpdatePasswordAndCredentials(
    testUser.username,
    "new-password1",
    false
  );

  expect(updatedUser.username).toBe(testUser.username);

  const loginDb = await getCollectionLogin();

  expect(loginDb).not.toBeNull();
  expect(loginDb[0].username).toBe(testUser.username);
  expect(await bcrypt.compare("new-password1", loginDb[0].password)).toBe(true);
  expect(loginDb[0].isAdmin).toBe(false);
});

test("UpdatePasswordAndCredentials - username not found", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );
  await expect(
    model.UpdatePasswordAndCredentials(
      "nonExistentUser",
      "new-password1",
      false
    )
  ).rejects.toThrow();

  const loginDb = await getCollectionLogin();
  expect(loginDb).not.toBeNull();
  expect(loginDb[0].username).toBe(testUser.username);
  expect(await bcrypt.compare(testLogin.password, loginDb[0].password)).toBe(
    true
  );
  expect(loginDb[0].isAdmin).toBe(testLogin.isAdmin);
});

test("UpdatePasswordAndCredentials - invalid password", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );
  await expect(
    model.UpdatePasswordAndCredentials(testUser.username, "short", false)
  ).rejects.toThrow();

  const loginDb = await getCollectionLogin();
  expect(loginDb).not.toBeNull();
  expect(loginDb[0].username).toBe(testUser.username);
  expect(await bcrypt.compare(testLogin.password, loginDb[0].password)).toBe(
    true
  );
  expect(loginDb[0].isAdmin).toBe(testLogin.isAdmin);
});

test("DeleteUser - success", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  const deletedUser = await model.DeleteUser(
    testUser.username,
    testLogin.password
  );
  expect(deletedUser.username).toBe(testUser.username);
  expect(deletedUser.pfp).toEqual(testUser.pfp);

  const userDb = await getCollectionUsers();
  expect(userDb).not.toBeNull();
  expect(userDb.length).toBe(0);

  const loginDb = await getCollectionLogin();
  expect(loginDb).not.toBeNull();
  expect(loginDb.length).toBe(0);
});

test("DeleteUser - username not found", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );
  await expect(
    model.DeleteUser("nonExistentUser", testLogin.password)
  ).rejects.toThrow();

  const userDb = await getCollectionUsers();
  expect(userDb).not.toBeNull();
  expect(userDb.length).toBe(1);
  expect(userDb[0].username).toBe(testUser.username);
  expect(userDb[0].pfp).toEqual(testUser.pfp);

  const loginDb = await getCollectionLogin();
  expect(loginDb).not.toBeNull();
  expect(loginDb.length).toBe(1);
  expect(loginDb[0].username).toBe(testUser.username);
  expect(await bcrypt.compare(testLogin.password, loginDb[0].password)).toBe(
    true
  );
  expect(loginDb[0].isAdmin).toBe(testLogin.isAdmin);
});

test("DeleteUser - invalid password", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  await expect(
    model.DeleteUser(testUser.username, "wrong-password")
  ).rejects.toThrow();

  const userDb = await getCollectionUsers();
  expect(userDb).not.toBeNull();
  expect(userDb.length).toBe(1);
  expect(userDb[0].username).toBe(testUser.username);
  expect(userDb[0].pfp).toEqual(testUser.pfp);

  const loginDb = await getCollectionLogin();
  expect(loginDb).not.toBeNull();
  expect(loginDb.length).toBe(1);
  expect(loginDb[0].username).toBe(testUser.username);
  expect(await bcrypt.compare(testLogin.password, loginDb[0].password)).toBe(
    true
  );
  expect(loginDb[0].isAdmin).toBe(testLogin.isAdmin);
});

test("ReadSingleUser - success", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  const user = await model.ReadSingleUser(testUser.username);

  expect(user.username).toBe(testUser.username);
  expect(user.pfp).toEqual(testUser.pfp);
});

test("ReadSingleUser - username not found", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );
  await expect(model.ReadSingleUser("nonExistentUser")).rejects.toThrow();
});

test("Login - success", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  const loginData = await model.Login(testUser.username, testLogin.password);
  expect(loginData.user.username).toBe(testUser.username);
  expect(loginData.user.pfp).toEqual(testUser.pfp);
  expect(loginData.isAdmin).toBe(testLogin.isAdmin);
});

test("Login - username not found", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );
  await expect(
    model.Login("nonExistentUser", testLogin.password)
  ).rejects.toThrow();
});

test("Login - invalid password", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );

  await expect(
    model.Login(testUser.username, "wrong-password")
  ).rejects.toThrow();
});

test("ReadAllUsers - success", async () => {
  await model.AddUser(
    testUser.username,
    testUser.pfp,
    testLogin.password,
    testLogin.isAdmin
  );
  const users = await model.ReadAllUsers();
  expect(users.length).toBe(1);
  expect(users[0].username).toBe(testUser.username);
  expect(users[0].pfp).toEqual(testUser.pfp);
});
