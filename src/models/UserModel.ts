interface User {
  username: string; //Primary key
  pfp: string;
}

interface LoginData {
  username: string; //Primary key
  password: string;
  isAdmin: boolean;
}

interface LoginResult {
  user: User;
  isAdmin: boolean;
}

const usersDbName = "FairGames_db";
const usersColName = "Users";
const dbName = "FairGames_db";
const collectionName = "Logins";
const defaultURL = `${process.env.URL_PRE}${process.env.MONGODB_PWD}${process.env.URL_POST}`;

import { MongoError, Db, MongoClient, Collection, Log } from "mongodb";
import { InvalidInputError } from "./InvalidInputError.js";
import { DatabaseError } from "./DatabaseError.js";
import { ValidatePassword } from "./Validator.js";
import * as bcrypt from "bcrypt";
const saltRounds = 5;

let userClient: MongoClient;
let userDb: Db;
let userCol: Collection<User> | undefined;

let client: MongoClient;
let db: Db;
let loginsCol: Collection<LoginData> | undefined;

async function InitializeUsers(
  database: string = usersDbName,
  resetFlag: boolean,
  url: string = defaultURL
): Promise<void> {
  try {
    userClient = new MongoClient(url);
    await userClient.connect();
    console.log("Connected to MongoDb (User)");

    userDb = userClient.db(database);

    let collectionCursor = userDb.listCollections({ name: usersColName });
    let collectionArray = await collectionCursor.toArray();
    if (resetFlag && collectionArray.length > 0) {
      let result = await userDb.collection(usersColName).drop();
      if (!result) {
        throw new DatabaseError("Didn't delete anything, for some reason.");
      }
    }
    if (collectionArray.length == 0) {
      const collation = { locale: "en", strength: 1 };
      await userDb.createCollection(usersColName, { collation: collation });
    }
    userCol = userDb.collection<User>(usersColName);
  } catch (err: unknown) {
    if (err instanceof MongoError) {
      throw new DatabaseError(`MongoDB connection failed:\n${err.message}`);
    } else {
      throw new DatabaseError(`Unexpected error:\n${err}`);
    }
  }
}

async function InitializeLogin(
  database: string = dbName,
  resetFlag: boolean,
  url: string = defaultURL
): Promise<void> {
  try {
    client = new MongoClient(url);
    await client.connect();
    console.log("Connected to MongoDb (Login Data)");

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
    loginsCol = db.collection<LoginData>(collectionName);
  } catch (err: unknown) {
    if (err instanceof MongoError) {
      throw new DatabaseError(`MongoDB connection failed:\n${err.message}`);
    } else {
      throw new DatabaseError(`Unexpected error:\n${err}`);
    }
  }
}

async function CloseUsers() {
  try {
    await userClient.close();
    console.log("MongoDb connection closed");
  } catch (err: unknown) {
    if (err instanceof Error) console.error(err.message);
    else console.error("Unknown error while closing the connection", err);
  }
}

async function CloseLogin() {
  try {
    await client.close();
    console.log("MongoDb connection closed");
  } catch (err: unknown) {
    if (err instanceof Error) console.error(err.message);
    else console.error("Unknown error while closing the connection", err);
  }
}

async function getLoginsCollection(): Promise<Collection<LoginData>> {
  if (!loginsCol) {
    throw new DatabaseError("Logins collection is not initialized.");
  }
  return loginsCol;
}

async function getUsersCollection(): Promise<Collection<User>> {
  if (!userCol) {
    throw new DatabaseError("Users collection is not initialized.");
  }
  return userCol;
}

async function UsernameTaken(username: string): Promise<boolean> {
  let result;
  try {
    result = await loginsCol?.findOne<LoginData>({ username: username });

    if (!result) {
      return false;
    }

    return true;
  } catch (err: unknown) {
    throw new DatabaseError(`A database error has occurred:\n${err}`);
  }
}

async function AddUser(
  username: string,
  pfp: string,
  password: string,
  isAdmin: boolean
): Promise<LoginResult> {
  try {
    if (!username) {
      throw new InvalidInputError("Blank username");
    }
    if (await UsernameTaken(username)) {
      throw new InvalidInputError("Username taken");
    }
    if (!ValidatePassword(password)) {
      throw new InvalidInputError("Provided password doesn't match criteria");
    }
    let tempLogin: LoginData = {
      username: username,
      password: await bcrypt.hash(password, saltRounds),
      isAdmin: isAdmin,
    };
    let tempUser: User = {
      username: username,
      pfp: pfp,
    };
    await loginsCol?.insertOne(tempLogin);
    await userCol?.insertOne(tempUser);
    return { user: tempUser, isAdmin: isAdmin };
  } catch (err: unknown) {
    if (err instanceof InvalidInputError) {
      throw err;
    } else {
      throw new DatabaseError(`This isn't supposed to happen:\n${err}`);
    }
  }
}

async function ReadSingleUser(username: string): Promise<User> {
  let result;
  try {
    result = await userCol?.findOne<User>({ username: username });
  } catch (err: unknown) {
    throw new DatabaseError(`A database error has occurred:\n${err}`);
  }
  if (!result) {
    throw new InvalidInputError(`Can't find the user ${username}`);
  }
  return result;
}

async function ReadAllUsers(): Promise<User[]> {
  let result;
  try {
    let cursor = await userCol?.find<User>({});
    result = cursor?.toArray();
  } catch (err: unknown) {
    throw new DatabaseError(`A database error has occurred:\n${err}`);
  }
  if (!result) {
    throw new InvalidInputError(`Can't get all the users.`);
  }
  return result;
}

async function Login(username: string, password: string): Promise<LoginResult> {
  let tempUser;
  try {
    tempUser = await loginsCol?.findOne<LoginData>({ username: username });

    const fakeHash =
      "$2b$10$C.wPbG5SH3EvJ6q8FAVO0eEVptOWQjkjpHJvswvx3/hnpXIB3Z1wK"; // hash for "fakepassword"
    const passwordMatch = tempUser
      ? await bcrypt.compare(password, tempUser.password)
      : await bcrypt.compare(password, fakeHash);

    if (!tempUser || !passwordMatch) {
      throw new InvalidInputError("Invalid username or password.");
    }
  } catch (err: unknown) {
    if (err instanceof InvalidInputError) {
      throw err;
    }
    throw new DatabaseError(`A database error has occurred:\n${err}`);
  }

  return {
    user: await ReadSingleUser(username),
    isAdmin: tempUser.isAdmin,
  };
}

async function UpdatePFP(username: string, pfp: string): Promise<User> {
  try {
    let result = await userCol?.updateOne(
      { username: username },
      {
        $set: {
          username: username,
          pfp: pfp,
        },
      }
    );
    if (result?.modifiedCount != 1) {
      throw new InvalidInputError(
        "Nothing modified, the username might not be in the database."
      );
    }
    let resultUser: User = { username: username, pfp: pfp };
    return resultUser;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    } else {
      throw new Error(`An unexpected error has occurred:\n${err}`);
    }
  }
}

async function UpdatePasswordAndCredentials(
  username: string,
  password: string,
  isAdmin: boolean
): Promise<User> {
  try {
    if (!ValidatePassword(password)) {
      throw new InvalidInputError("Provided password doesn't match criteria");
    }
    let result = await loginsCol?.updateOne(
      { username: username },
      {
        $set: {
          username: username,
          password: await bcrypt.hash(password, saltRounds),
          isAdmin: isAdmin,
        },
      }
    );
    if (result?.modifiedCount != 1) {
      throw new InvalidInputError(
        "Nothing modified, the username might not be in the database."
      );
    }
    return await ReadSingleUser(username);
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    } else {
      throw new Error(`An unexpected error has occurred:\n${err}`);
    }
  }
}

async function DeleteUser(nameToDel: string, password: string): Promise<User> {
  try {
    let backup = await ReadSingleUser(nameToDel);
    let validate = await Login(nameToDel, password);
    if (!validate.user) {
      throw new InvalidInputError("No user found to delete.");
    }
    await userCol?.deleteOne({ username: nameToDel });
    await loginsCol?.deleteOne({ username: nameToDel });
    return backup;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    } else {
      throw new Error(`An unexpected error has occurred:\n${err}`);
    }
  }
}

export {
  User,
  LoginData,
  LoginResult,
  InitializeUsers,
  InitializeLogin,
  CloseUsers,
  CloseLogin,
  AddUser,
  UpdatePFP,
  UpdatePasswordAndCredentials,
  DeleteUser,
  ReadSingleUser,
  Login,
  ReadAllUsers,
  getLoginsCollection,
  getUsersCollection,
};
