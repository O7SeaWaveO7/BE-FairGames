import { ReadSingleGenreById } from "./GenreModel.js";
import { ReadSingleApprovedGame } from "./GameModel.js";
import { ReadSingleUser } from "./UserModel.js";
import { InvalidInputError } from "./InvalidInputError.js";
import { ObjectId } from "mongodb";

async function ValidateGame(
  title: string,
  publisher: string,
  developer: string,
  publicationDate: Date,
  picture: string, // Allow either an string or a URL
  genres: ObjectId[],
  links: string[]
): Promise<boolean> {
  if (!title) {
    throw new InvalidInputError("Title is empty");
  }
  if (!publisher) {
    throw new InvalidInputError("Publisher is empty");
  }
  if (!developer) {
    throw new InvalidInputError("Developer is empty");
  }

  const parsedDate =
    typeof publicationDate === "string"
      ? new Date(publicationDate)
      : publicationDate;
  if (!parsedDate || isNaN(parsedDate.getTime())) {
    throw new InvalidInputError("Publication date is invalid");
  }

  if (genres == null || genres == undefined || genres.length === 0) {
    throw new InvalidInputError("No genres provided");
  }

  for (const genreId of genres) {
    const genre = await ReadSingleGenreById(new ObjectId(genreId));
    if (!genre || !genre.name) {
      throw new InvalidInputError(`Genre not found in database: ${genreId}`);
    }
  }

  if (links == null || links == undefined || links.length === 0) {
    throw new InvalidInputError("No links provided");
  }

  return true;
}

function ValidatePassword(password: string): boolean {
  if (password.length < 10) {
    throw new InvalidInputError(
      "Password is not long enough (min 10 characters)"
    );
  }
  if (!/\d/.test(password)) {
    throw new InvalidInputError("Password doesn't contain a number");
  }
  if (!/[`!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~]/.test(password)) {
    throw new InvalidInputError("Password doesn't contain a special symbol");
  }

  return true;
}

async function ValidateReview(
  description: string | undefined,
  rating: number | undefined,
  gameId: ObjectId,
  reviewerUsername: string
): Promise<boolean> {
  const userAddedDescription = description ? description.length > 0 : false; //true if user gave description
  const userAddedRating = rating !== undefined ? true : false; //true if user added start rating

  //make sure user entered at least one rating option
  if (!userAddedDescription && !userAddedRating) {
    throw new InvalidInputError(
      "User must provide at least a description or a rating."
    );
  }

  if (userAddedDescription) {
    if (description && description.length >= 50) {
      throw new InvalidInputError("Description is too short.");
    }
  }

  if (userAddedRating) {
    if (rating !== undefined && (rating > 5 || rating < 1)) {
      throw new InvalidInputError("Rating out of range.");
    }
  }

  if ((await ReadSingleApprovedGame(gameId)) == null) {
    throw new InvalidInputError("Invalid game selected for review.");
  }
  if ((await ReadSingleUser(reviewerUsername)) == null) {
    throw new InvalidInputError("Invalid user selected for review.");
  }
  return true;
}

export { ValidateGame, ValidatePassword, ValidateReview };
