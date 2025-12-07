import { User } from "../models/UserModel.js";
import { v4 as uuidv4 } from "uuid";

class Session {
    user: User
    isAdmin: boolean
    expires: Date

    constructor(user: User, isAdmin: boolean, expires: Date) {
        this.user = user;
        this.isAdmin = isAdmin;
        this.expires = expires;
    }

    isExpired(): boolean {
        return this.expires < new Date();
    }
}

const sessions: Record<string, Session> = {};

function createSession(user: User, isAdmin: boolean, numMinutes: number): string {
    const sessionId: string = uuidv4();
    const expires = new Date(Date.now() + numMinutes * 60000);
    const thisSession: Session = new Session(user, isAdmin, expires);
    sessions[sessionId] = thisSession;
    console.log(`Session created: ${sessionId}`);
    return sessionId;
}

function getSession(sessionId: string): Session | undefined {
    console.log(sessions[sessionId])
    return sessions[sessionId];
}

function deleteSession(sessionId: string): void {
  delete sessions[sessionId];
}

export { Session, createSession, getSession, deleteSession };