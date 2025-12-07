import * as GameModel from "./models/GameModel.js";
import * as UserModel from './models/UserModel.js';
import * as GenreModel from "./models/GenreModel.js";
import * as ReviewModel from "./models/ReviewModel.js";

import app from "./app.js";

console.log("hello");

const port: number = 1339;
const url = `${process.env.URL_PRE}${process.env.MONGODB_PWD}${process.env.URL_POST}`;

console.log("MongoDB connection URL:", url);

// Initialize both Approved and Unapproved collections
async function initializeDatabaseAndStartServer() {
  try {
    await GameModel.InitializeApproved("Games_Approved", false, url);
    await GameModel.InitializeUnapproved("Games_Unapproved", false, url);
    await UserModel.InitializeLogin("Logins", false, url);
    await UserModel.InitializeUsers("Users", false, url);
    await GenreModel.Initialize("Genres", false, url);
    await ReviewModel.Initialize("Review", false, url);

    app.listen(port, () => {
      console.log(`Server running at http://localhost:${port}/`);
    });
  } catch (error) {
    console.error("Error initializing the database:", error);
  }
}

initializeDatabaseAndStartServer();
