/*
 * One-off legacy MongoDB cleanup. This file is intentionally not wired into
 * any package script and is never run automatically.
 *
 * Run manually with mongosh, for example:
 *   mongosh "$env:MONGODB_URI" scripts/delete-resume-collection.js
 *
 * If MONGO_DB is set, the script selects that database. Otherwise it uses the
 * database selected by the connection URI.
 */

const database = process.env.MONGO_DB ? db.getSiblingDB(process.env.MONGO_DB) : db;
const collectionName = "resumes";

if (!database.getCollectionNames().includes(collectionName)) {
  print(`Collection ${collectionName} does not exist in ${database.getName()}; nothing to delete.`);
} else {
  const dropped = database.getCollection(collectionName).drop();
  printjson({ database: database.getName(), collection: collectionName, dropped });
}
