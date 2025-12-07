import express, { Request, Response } from 'express';
const router = express.Router();
const routeRoot = "/";


/**
 * @summary handles errors when invalid url 
 */
router.all("*", handleErrorController); // Make sure this route is added to the app last!
function handleErrorController(request: Request, response: Response) : void {
    response.status(404);
    response.send("Invalid URL entered.  Please try again.");
}

export {router, routeRoot};
