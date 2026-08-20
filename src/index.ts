import { hashPassword,checkPasswordHash, makeJWT, getBearerToken,validateJWT, makeRefreshToken, getAPIKey, } from "./auth.js";
import {
  createRefreshToken,
  getUserFromRefreshToken,
  revokeRefreshToken,
} from "./db/queries/refreshTokens.js";
import { getChirp, deleteChirp } from "./db/queries/chirps.js";
import { getChirps } from "./db/queries/chirps.js";
import { createChirp } from "./db/queries/chirps.js";
import { createUser, getUserByEmail ,upgradeUserToChirpyRed,} from "./db/queries/users.js";
import { deleteAllUsers, updateUser, } from "./db/queries/users.js";
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import express, { Request, Response, NextFunction } from "express";
import { config } from "./config.js";

const migrationClient = postgres(config.db.url, { max: 1 });
await migrate(
  drizzle(migrationClient),
  config.db.migrationConfig,
);

const app = express();
app.use(express.json());
const PORT = 8080;

function middlewareLogResponses(
  req: Request,
  res: Response,
  next: NextFunction
) {
  res.on("finish", () => {
    if (res.statusCode !== 200) {
      console.log(
        `[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`
      );
    }
  });

  next();
}

function middlewareMetricsInc(
  req: Request,
  res: Response,
  next: NextFunction
) {
  config.api.fileserverHits++;
  next();
}

async function handlerRefresh(req: Request, res: Response) {
  const refreshToken = getBearerToken(req);

  const userId = await getUserFromRefreshToken(refreshToken);

  if (!userId) {
    throw new UnauthorizedError("Invalid refresh token");
  }

  const token = makeJWT(
    userId,
    60 * 60,
    config.api.jwtSecret,
  );

  res.status(200).json({
    token,
  });
}

async function handlerRevoke(req: Request, res: Response) {
  const refreshToken = getBearerToken(req);

  await revokeRefreshToken(refreshToken);

  res.status(204).send();
}

async function handlerLogin(req: Request, res: Response) {
  const params = req.body;

  const user = await getUserByEmail(params.email);

  if (!user) {
    res.status(401).json({
      error: "incorrect email or password",
    });
    return;
  }

  const passwordMatch = await checkPasswordHash(
    params.password,
    user.hashedPassword,
  );

  if (!passwordMatch) {
    res.status(401).json({
      error: "incorrect email or password",
    });
    return;
  }

  const token = makeJWT(
    user.id,
    60 * 60,
    config.api.jwtSecret,
  );

  const refreshToken = makeRefreshToken();

  const refreshTokenExpiresAt = new Date(
    Date.now() + 60 * 24 * 60 * 60 * 1000,
  );

  await createRefreshToken(
    refreshToken,
    user.id,
    refreshTokenExpiresAt,
  );

  res.status(200).json({
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    isChirpyRed: user.isChirpyRed,
    token,
    refreshToken,
  });
}

async function handlerGetChirps(req: Request, res: Response) {
  let authorId = "";
  const authorIdQuery = req.query.authorId;

  const sortQuery = req.query.sort;
  let sort = "asc";

if (typeof sortQuery === "string") {
  sort = sortQuery;
}

  if (typeof authorIdQuery === "string") {
    authorId = authorIdQuery;
  }

const chirps = await getChirps(authorId);

chirps.sort((a, b) => {
  if (sort === "desc") {
    return b.createdAt.getTime() - a.createdAt.getTime();
  }

  return a.createdAt.getTime() - b.createdAt.getTime();
});
  res.status(200).json(chirps);
}

async function handlerGetChirp(req: Request, res: Response) {
  const chirpId = req.params.chirpId as string;

  const chirp = await getChirp(chirpId);

  if (!chirp) {
    throw new NotFoundError("Chirp not found");
  }

  res.status(200).json(chirp);
}


async function handlerDeleteChirp(req: Request, res: Response) {
  const chirpId = req.params.chirpId as string;

  let userId: string;

  try {
    const token = getBearerToken(req);
    userId = validateJWT(token, config.api.jwtSecret);
  } catch {
    throw new UnauthorizedError("Invalid token");
  }

  const chirp = await getChirp(chirpId);

  if (!chirp) {
    throw new NotFoundError("Chirp not found");
  }

  if (chirp.userId !== userId) {
    throw new ForbiddenError("You are not the author of this chirp");
  }

  await deleteChirp(chirpId);

  res.status(204).send();
}

async function handlerPolkaWebhook(req: Request, res: Response) {
let apiKey: string;

try {
  apiKey = getAPIKey(req);
} catch {
  throw new UnauthorizedError("Invalid API key");
}

if (apiKey !== config.api.polkaKey) {
  throw new UnauthorizedError("Invalid API key");
}
  const { event, data } = req.body;

  if (event !== "user.upgraded") {
    res.status(204).send();
    return;
  }

  const user = await upgradeUserToChirpyRed(data.userId);

  if (!user) {
    throw new NotFoundError("User not found");
  }

  res.status(204).send();
}

async function handlerCreateChirp(req: Request, res: Response) {
  const { body} = req.body;

  
const token = getBearerToken(req);

let userId: string;

try {
  userId = validateJWT(token, config.api.jwtSecret);
} catch {
  throw new UnauthorizedError("Invalid token");
}
  if (body.length > 140) {
    throw new BadRequestError(
      "Chirp is too long. Max length is 140",
    );
  }

  const profaneWords = ["kerfuffle", "sharbert", "fornax"];

  const cleanedBody = body
    .split(" ")
    .map((word: string) => {
      if (profaneWords.includes(word.toLowerCase())) {
        return "****";
      }

      return word;
    })
    .join(" ");

  const chirp = await createChirp({
    body: cleanedBody,
    userId: userId,
  });

  res.status(201).json(chirp);
}


async function handlerUpdateUser(req: Request, res: Response) {

  let userId: string;

  try {
      const token = getBearerToken(req);
  userId = validateJWT(token, config.api.jwtSecret);
} catch {
    throw new UnauthorizedError("Invalid token");
  }

  const { email, password } = req.body;

  const hashedPassword = await hashPassword(password);

  const user = await updateUser(
    userId,
    email,
    hashedPassword,
  );

  res.status(200).json({
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    isChirpyRed: user.isChirpyRed,
  });
}

async function handlerCreateUser(req: Request, res: Response) {
  const params = req.body;

  const hashedPassword = await hashPassword(params.password);

  const user = await createUser({
    email: params.email,
    hashedPassword: hashedPassword,
  });

  res.status(201).json({
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
     isChirpyRed: user.isChirpyRed,
  });
}

function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if(err instanceof BadRequestError){
    res.status(400).json({error: err.message});
}
 else if(err instanceof UnauthorizedError){
    res.status(401).json({error: err.message});
}
else if(err instanceof ForbiddenError){
    res.status(403).json({error: err.message});
}
else if(err instanceof NotFoundError){
    res.status(404).json({error: err.message});
}else{
  console.log(err);

  res.status(500).json({
    error: "Something went wrong on our end",
  });
}
}

function handlerReadiness(req: Request, res: Response) {
  res.set("Content-Type", "text/plain; charset=utf-8");
  res.send("OK");
}

function handlerMetrics(req: Request, res: Response) {
  res.set("Content-Type", "text/html; charset=utf-8");
  res.send(`
    <html>
      <body>
        <h1>Welcome, Chirpy Admin</h1>
        <p>Chirpy has been visited ${config.api.fileserverHits} times!</p>
      </body>
    </html>`);

}

async function handlerReset(req: Request, res: Response) {
  if(config.api.platform !== "dev"){
     res.status(403).send("Forbidden");
     return;
}
  await deleteAllUsers();
  config.api.fileserverHits = 0;
  res.send("Hits reset to 0");
}
function handlerValidateChirp(req: Request, res: Response) {
  type parameters = {
    body: string;
  };

  const params: parameters = req.body;

  if (params.body.length > 140) {
     throw new BadRequestError("Chirp is too long. Max length is 140");
  }

  const profaneWords = ["kerfuffle", "sharbert", "fornax"];

  const cleanedBody = params.body
    .split(" ")
    .map((word) => {
      if (profaneWords.includes(word.toLowerCase())) {
        return "****";
      }

      return word;
    })
    .join(" ");

  res
    .status(200)
    .set("Content-Type", "application/json")
    .send(
      JSON.stringify({
        cleanedBody: cleanedBody,
      }),
    );
}
app.use(middlewareLogResponses);

app.get("/api/healthz", handlerReadiness);

app.use("/app", middlewareMetricsInc);
app.use("/app", express.static("./src/app"));

app.get("/admin/metrics", handlerMetrics);

app.post("/api/users", handlerCreateUser);
app.post("/api/login", handlerLogin);
app.post("/api/polka/webhooks", handlerPolkaWebhook);
app.put("/api/users", handlerUpdateUser);	
app.post("/api/refresh", handlerRefresh);
app.post("/api/revoke", handlerRevoke);

app.post("/admin/reset", handlerReset);

app.post("/api/chirps", handlerCreateChirp);
app.get("/api/chirps", handlerGetChirps);
app.delete("/api/chirps/:chirpId", handlerDeleteChirp);
app.get("/api/chirps/:chirpId", handlerGetChirp);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});

class BadRequestError extends Error {
  constructor(message: string){
   super(message);
}
}
class UnauthorizedError extends Error {
  constructor(message: string){
   super(message);
}
}
class ForbiddenError extends Error {
  constructor(message: string){
   super(message);
}
}
class NotFoundError extends Error {
  constructor(message: string){
   super(message);
}
}
