import pino from "pino";

const streams = [
  {
    level: "trace",
    stream: process.stdout, // logs to the standard output
  },
  {
    level: "trace",
    stream: pino.destination("logs/server-log"), // log to this file
  },
];

const logger = pino(
  {
    level: "info",
  },
  pino.multistream(streams)
);

export default logger;
