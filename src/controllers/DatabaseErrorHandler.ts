import { Response } from "express";
import { DatabaseError } from "../models/DatabaseError.js";
import { InvalidInputError } from "../models/InvalidInputError.js";

// Helper function for consistent error handling
/**
 * @summary Handles database-related errors and sends appropriate response
 * @param {unknown} error - The error thrown
 * @param {Response} response - The response object
 */
function handleDatabaseError(error: unknown, response: Response): void {
    if (error instanceof InvalidInputError) {
      console.warn(`Invalid input error: ${error.message}`);
      response.status(400).send(`Invalid input data: ${error.message}`);
    } else if (error instanceof DatabaseError) {
      console.error(`Database error: ${error.message}`);
      response.status(500).send(`Database error: ${error.message}`);
    } else {
      console.error(`Unexpected error: ${error}`);
      response.status(500).send("An unexpected error occurred.");
    }
  }

export { handleDatabaseError }