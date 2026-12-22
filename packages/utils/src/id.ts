import { customAlphabet } from "nanoid";

const ID_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const ID_LENGTH = 21;

const nanoid = customAlphabet(ID_ALPHABET, ID_LENGTH);

export const generateId = (): string => nanoid();
