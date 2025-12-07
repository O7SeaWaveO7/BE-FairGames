interface Genre {
  _id?: ObjectId; //Primary key
  name: string;
}

const dbName = "FairGames_db";
const collectionName = "Genres";
const defaultURL = `${process.env.URL_PRE}${process.env.MONGODB_PWD}${process.env.URL_POST}`;

import { MongoError, Db, MongoClient, Collection, ObjectId } from "mongodb";
import { InvalidInputError } from "./InvalidInputError.js";
import { DatabaseError } from "./DatabaseError.js";
import logger from "../logger.js";

let client: MongoClient;
let db: Db;
let genresCol: Collection<Genre> | undefined;

async function Initialize(
  database: string = dbName,
  resetFlag: boolean,
  url: string = defaultURL
): Promise<void> {
  try {
    client = new MongoClient(url);
    await client.connect();
    console.log("Connected to MongoDb (Genre)");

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
    genresCol = db.collection<Genre>(collectionName);
  } catch (err: unknown) {
    if (err instanceof MongoError) {
      throw new DatabaseError(`MongoDB connection failed:\n${err.message}`);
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

async function AddGenre(genreName: string): Promise<Genre> {
  try {
    if (!genresCol)
      throw new DatabaseError("Genres collection is not initialized.");
    if (!genreName) throw new InvalidInputError("Provided genre is invalid.");

    const insertGenre: Genre = {
      _id: new ObjectId(),
      name: genreName,
    };

    const result = await genresCol?.insertOne(insertGenre);
    if (!result)
      throw new DatabaseError("Failed to insert genre into the database.");
    return insertGenre;
  } catch (err: unknown) {
    throw err;
  }
}

async function ReadSingleGenre(genreName: string): Promise<Genre> {
  try {
    if (!genresCol)
      throw new DatabaseError("Genres collection is not initialized.");

    const result = await genresCol?.findOne<Genre>({ name: genreName });

    if (!result)
      throw new InvalidInputError(`Can't find the genre named ${genreName}`);

    return result;
  } catch (err: unknown) {
    throw err;
  }
}

async function ReadSingleGenreById(genreId: ObjectId): Promise<Genre> {
  try {
    if (!genresCol)
      throw new DatabaseError("Genres collection is not initialized.");

    const result = await genresCol?.findOne<Genre>({ _id: genreId });
    if (!result)
      throw new InvalidInputError(`Can't find the genre named ${genreId}`);
    return result;
  } catch (err: unknown) {
    throw err;
  }
}

async function ReadAllGenres(): Promise<Genre[]> {
  try {
    if (!genresCol)
      throw new DatabaseError("Genres collection is not initialized.");

    let cursor = await genresCol?.find<Genre>({});

    const result = await cursor?.toArray();
    if (!result)
      throw new DatabaseError(`The result came out wrong, I don't know how.`);
    return result.sort((a, b) => a.name.localeCompare(b.name));
  } catch (err: unknown) {
    throw err;
  }
}

async function UpdateGenre(oldName: string, newName: string): Promise<Genre> {
  try {
    if (!newName) throw new InvalidInputError("Provided genre is invalid.");

    let result = await genresCol?.updateOne(
      { name: oldName },
      {
        $set: {
          name: newName,
        },
      }
    );
    if (result?.modifiedCount != 1) {
      throw new InvalidInputError(
        "Nothing modified, the name might not be in the database."
      );
    }
    let resultGenre: Genre = { name: newName };
    return resultGenre;
  } catch (err: unknown) {
    logger.error("Error in UpdateGenre:", err);
    throw err;
  }
}

async function DeleteGenre(nameToDel: string): Promise<Genre> {
  try {
    let backup = await ReadSingleGenre(nameToDel);
    await genresCol?.deleteMany({ name: nameToDel });
    return backup;
  } catch (err: unknown) {
    throw err;
  }
}

export {
  Genre,
  Initialize,
  Close,
  AddGenre,
  ReadAllGenres,
  ReadSingleGenre,
  ReadSingleGenreById,
  UpdateGenre,
  DeleteGenre,
  genresCol,
};
