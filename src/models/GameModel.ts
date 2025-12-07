interface Game {
  _id?: ObjectId; //Primary key
  title: string;
  publisher: string;
  developer: string;
  publicationDate: Date;
  picture: string;
  genres: ObjectId[]; //Stores the genres (their primary keys) of this game (genre objects)
  links: string[]; //Links to where the game can be obtained (Steam, etc.)
}

const dbName = "Fair Games_db";
const unapprovedColName = "Games_Unapproved";
const approvedColName = "Games_Approved";

import { ObjectId } from "mongodb";
import { MongoError, Db, MongoClient, Collection } from "mongodb";
import { InvalidInputError } from "./InvalidInputError.js";
import { DatabaseError } from "./DatabaseError.js";
import { ValidateGame } from "./Validator.js";
import { Genre } from "./GenreModel.js";
import { a, g } from "vitest/dist/chunks/suite.d.FvehnV49.js";

let client_Unapproved: MongoClient;
let client_Approved: MongoClient;
let db_Unapproved: Db;
let db_Approved: Db;
let gameUnapprovedCol: Collection<Game> | undefined;
let gameApprovedCol: Collection<Game> | undefined;

async function InitializeUnapproved(
  database: string = dbName,
  resetFlag: boolean,
  url: string
): Promise<void> {
  try {
    client_Unapproved = new MongoClient(url);
    await client_Unapproved.connect();
    console.log("Connected to MongoDb (Unapproved Games)");

    db_Unapproved = client_Unapproved.db(database);

    let collectionCursor = db_Unapproved.listCollections({
      name: unapprovedColName,
    });
    let collectionArray = await collectionCursor.toArray();
    if (resetFlag && collectionArray.length > 0) {
      let result = await db_Unapproved.collection(unapprovedColName).drop();
      if (!result) {
        throw new DatabaseError("Didn't delete anything, for some reason.");
      }
    }
    if (collectionArray.length == 0) {
      const collation = { locale: "en", strength: 1 };
      await db_Unapproved.createCollection(unapprovedColName, {
        collation: collation,
      });
    }
    gameUnapprovedCol = db_Unapproved.collection<Game>(unapprovedColName);
  } catch (err: unknown) {
    if (err instanceof MongoError) {
      throw new DatabaseError(`MongoDB connection failed:\n${err.message}`);
    } else {
      throw new DatabaseError(`Unexpected error:\n${err}`);
    }
  }
}

async function CloseUnapproved() {
  try {
    await client_Unapproved.close();
    console.log("MongoDb connection closed");
  } catch (err: unknown) {
    if (err instanceof Error) console.error(err.message);
    else console.error("Unknown error while closing the connection", err);
  }
}

async function InitializeApproved(
  database: string = dbName,
  resetFlag: boolean,
  url: string
): Promise<void> {
  try {
    client_Approved = new MongoClient(url);
    await client_Approved.connect();
    console.log("Connected to MongoDb (Approved Games)");

    db_Approved = client_Approved.db(database);

    let collectionCursor = db_Approved.listCollections({
      name: approvedColName,
    });
    let collectionArray = await collectionCursor.toArray();
    if (resetFlag && collectionArray.length > 0) {
      let result = await db_Approved.collection(approvedColName).drop();
      if (!result) {
        throw new DatabaseError("Didn't delete anything, for some reason.");
      }
    }
    if (collectionArray.length == 0) {
      const collation = { locale: "en", strength: 1 };
      await db_Approved.createCollection(approvedColName, {
        collation: collation,
      });
    }
    gameApprovedCol = db_Approved.collection<Game>(approvedColName);
  } catch (err: unknown) {
    if (err instanceof MongoError) {
      throw new DatabaseError(`MongoDB connection failed:\n${err.message}`);
    } else {
      throw new DatabaseError(`Unexpected error:\n${err}`);
    }
  }
}

async function CloseApproved() {
  try {
    await client_Approved.close();
    console.log("MongoDb connection closed");
  } catch (err: unknown) {
    if (err instanceof Error) console.error(err.message);
    else console.error("Unknown error while closing the connection", err);
  }
}

async function AddGameToUnapproved(
  title: string,
  publisher: string,
  developer: string,
  publicationDate: Date,
  picture: string,
  genres: ObjectId[],
  links: string[]
): Promise<Game> {
  try {
    if (!gameUnapprovedCol)
      throw new DatabaseError("Unapproved game not initialized");
    if (
      !(await ValidateGame(
        title,
        publisher,
        developer,
        publicationDate,
        picture,
        genres,
        links
      ))
    )
      throw new InvalidInputError("Provided game is invalid.");

    let tempUnapprovedGame: Game = {
      _id: new ObjectId(), //MongoDB will generate an _id for you
      title: title,
      publisher: publisher,
      developer: developer,
      publicationDate: publicationDate,
      picture: picture,
      genres: genres,
      links: links,
    };

    await gameUnapprovedCol?.insertOne(tempUnapprovedGame);
    return tempUnapprovedGame;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`An invalid input has occurred:\n${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`An Database error has occured:\n${err}`);
    else throw err;
  }
}

async function ApproveGame(id: ObjectId): Promise<Game> {
  try {
    if (!gameUnapprovedCol && !gameApprovedCol)
      throw new DatabaseError("Unapproved or approved game not initialized");
    let game = await ReadSingleUnapprovedGame(id);

    if (
      !(await ValidateGame(
        game.title,
        game.publisher,
        game.developer,
        game.publicationDate,
        game.picture,
        game.genres,
        game.links
      ))
    )
      throw new InvalidInputError("Selected game is invalid.");

    await gameApprovedCol?.insertOne({ _id: new ObjectId(), ...game });
    await DeleteUnapprovedGame(id);
    return game;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`An invalid input has occurred:\n${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function ReadSingleUnapprovedByTitle(title: string): Promise<Game> {
  try {
    if (!gameUnapprovedCol)
      throw new DatabaseError("Unapproved game not initialized");

    const result = await gameUnapprovedCol?.findOne<Game>({ title: title });
    if (!result)
      throw new InvalidInputError(`Can't find the game with title ${title}`);

    return result;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`A Invalid Input has occurred: ${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function ReadSingleUnapprovedGame(id: ObjectId): Promise<Game> {
  try {
    if (!gameUnapprovedCol)
      throw new DatabaseError("Unapproved game not initialized");

    const result = await gameUnapprovedCol?.findOne<Game>({ _id: id });
    if (!result)
      throw new InvalidInputError(`Can't find the game with id ${id}`);

    return result;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`A Invalid Input has occurred: ${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function ReadAllUnapprovedGames(): Promise<Game[]> {
  try {
    if (!gameUnapprovedCol)
      throw new DatabaseError("Unapproved game not initialized");

    const cursor = await gameUnapprovedCol.find<Game>({});
    const result = await cursor.toArray();
    if (!result)
      throw new DatabaseError(`The result came out wrong, I don't know how.`);

    return result;
  } catch (err: unknown) {
    if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function ReadSingleApprovedGame(id: ObjectId): Promise<Game> {
  try {
    if (!gameApprovedCol)
      throw new DatabaseError("Approved game not initialized");

    const result = await gameApprovedCol?.findOne<Game>({ _id: id });
    if (!result)
      throw new InvalidInputError(`Can't find the game with id ${id}`);

    return result;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`A Invalid Input has occurred: ${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function ReadSingleApprovedByTitle(title: string): Promise<Game> {
  try {
    if (!gameApprovedCol)
      throw new DatabaseError("Approved game not initialized");

    const result = await gameApprovedCol?.findOne<Game>({ title: title });
    if (!result)
      throw new InvalidInputError(`Can't find the game with title ${title}`);

    return result;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`A Invalid Input has occurred: ${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function ReadAllApprovedGames(): Promise<Game[]> {
  try {
    if (!gameApprovedCol)
      throw new DatabaseError("Approved game not initialized");

    let cursor = await gameApprovedCol?.find<Game>({});
    const result = await cursor?.toArray();
    if (!result)
      throw new DatabaseError(`The result came out wrong, I don't know how.`);

    return result;
  } catch (err: unknown) {
    if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function UpdateUnapprovedGame(
  id: ObjectId,
  title: string,
  publisher: string,
  developer: string,
  publicationDate: Date,
  picture: string,
  genres: ObjectId[],
  links: string[]
): Promise<Game> {
  try {
    if (!gameUnapprovedCol)
      throw new DatabaseError("Unapproved game not initialized");

    const gameId = await gameUnapprovedCol?.findOne({ _id: id });
    if (!gameId) throw new InvalidInputError("Provided game is invalid.");

    if (
      !(await ValidateGame(
        title,
        publisher,
        developer,
        publicationDate,
        picture,
        genres,
        links
      ))
    )
      throw new InvalidInputError("Provided game is invalid.");

    let result = await gameUnapprovedCol?.updateOne(
      { _id: id },
      {
        $set: {
          title: title,
          publisher: publisher,
          developer: developer,
          publicationDate: publicationDate,
          picture: picture,
          genres: genres,
          links: links,
        },
      }
    );
    if (result?.modifiedCount != 1)
      throw new InvalidInputError(
        "Nothing modified, the game might not be in the database."
      );

    let resultGame: Game = {
      title: title,
      publisher: publisher,
      developer: developer,
      publicationDate: publicationDate,
      picture: picture,
      genres: genres,
      links: links,
    };
    return resultGame;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`An invalid input has occurred:\n${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function UpdateApprovedGame(
  id: ObjectId,
  title: string,
  publisher: string,
  developer: string,
  publicationDate: Date,
  picture: string,
  genres: ObjectId[],
  links: string[]
): Promise<Game> {
  try {
    if (!gameApprovedCol)
      throw new DatabaseError("Approved game not initialized");

    const gameId = await gameApprovedCol?.findOne({ _id: id });
    if (!gameId) throw new InvalidInputError("Provided game is invalid.");

    if (
      !(await ValidateGame(
        title,
        publisher,
        developer,
        publicationDate,
        picture,
        genres,
        links
      ))
    )
      throw new InvalidInputError("Provided game is invalid.");

    let result = await gameApprovedCol?.updateOne(
      { _id: id },
      {
        $set: {
          title: title,
          publisher: publisher,
          developer: developer,
          publicationDate: publicationDate,
          picture: picture,
          genres: genres,
          links: links,
        },
      }
    );
    if (result?.modifiedCount != 1)
      throw new InvalidInputError(
        "Nothing modified, the game might not be in the database."
      );

    let resultGame: Game = {
      title: title,
      publisher: publisher,
      developer: developer,
      publicationDate: publicationDate,
      picture: picture,
      genres: genres,
      links: links,
    };
    return resultGame;
  } catch (err: unknown) {
    if (err instanceof InvalidInputError)
      throw new InvalidInputError(`An invalid input has occurred:\n${err}`);
    else if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else throw err;
  }
}

async function DeleteUnapprovedGame(id: ObjectId): Promise<Game> {
  try {
    if (!gameUnapprovedCol)
      throw new DatabaseError("Unapproved game not initialized");

    const backup = await gameUnapprovedCol?.findOne<Game>({ _id: id });
    if (!backup)
      throw new InvalidInputError(`Can't find the game with id ${id}`);
    await gameUnapprovedCol?.deleteOne({ _id: id });

    return backup;
  } catch (err: unknown) {
    if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else if (err instanceof InvalidInputError)
      throw new InvalidInputError(`An invalid input has occurred:\n${err}`);
    else throw err;
  }
}

async function DeleteApprovedGame(id: ObjectId): Promise<Game> {
  try {
    if (!gameApprovedCol)
      throw new DatabaseError("Approved game not initialized");

    const backup = await gameApprovedCol?.findOne<Game>({ _id: id });
    if (!backup)
      throw new InvalidInputError(`Can't find the game with id ${id}`);
    await gameApprovedCol?.deleteOne({ _id: id });

    return backup;
  } catch (err: unknown) {
    if (err instanceof DatabaseError)
      throw new DatabaseError(`A database error has occurred:\n${err}`);
    else if (err instanceof InvalidInputError)
      throw new InvalidInputError(`An invalid input has occurred:\n${err}`);
    else throw err;
  }
}

export {
  Game,
  InitializeUnapproved,
  InitializeApproved,
  CloseUnapproved,
  CloseApproved,
  AddGameToUnapproved,
  ApproveGame,
  ReadAllUnapprovedGames,
  ReadAllApprovedGames,
  ReadSingleUnapprovedGame,
  ReadSingleApprovedGame,
  ReadSingleUnapprovedByTitle,
  ReadSingleApprovedByTitle,
  UpdateUnapprovedGame,
  UpdateApprovedGame,
  DeleteUnapprovedGame,
  DeleteApprovedGame,
  gameUnapprovedCol,
  gameApprovedCol,
};
