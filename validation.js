function requireValue(ok, message = "Invalid input") {
  if (!ok) throw Object.assign(new Error(message), { status: 400, data: {} });
}
const image = /^\/uploads\/[a-z0-9-]+\.(png|webp|jpg|jpeg)$/i;
const kinds = {
  Disaster: [
    "name type severity affected_population risk_score",
    "active monitoring resolved",
    "name type severity",
  ],
  IncidentReport: [
    "title description type reporter_name reporter_contact image_url severity ai_verification",
    "pending verified rejected",
    "title description type",
  ],
  Resource: [
    "name type quantity unit contact_person assigned_disaster_id assigned_disaster_name",
    "available en_route deployed",
    "name type quantity",
  ],
  VictimReport: [
    "description people_count vulnerability reporter_name ai_priority ai_recommendation",
    "pending in_progress rescued",
    "description people_count vulnerability",
  ],
  Alert: [
    "title message priority channels language region recipient_count",
    "draft",
    "title message priority channels language region",
  ],
};
const ranges = {
  latitude: [-90, 90],
  longitude: [-180, 180],
  quantity: [1, 1e9],
  people_count: [1, 1e9],
  affected_population: [0, 1e10],
  risk_score: [0, 100],
  recipient_count: [0, 1e10],
  ai_priority: [0, 100],
};
export function validateRecord(kind, body, previous = {}) {
  requireValue(body && typeof body === "object" && !Array.isArray(body));
  const [fields, statuses, required] = kinds[kind];
  const geo = kind === "Alert" ? "" : " location_name latitude longitude";
  const allowed = (fields + " status" + geo).split(" ");
  for (const [key, value] of Object.entries(body)) {
    requireValue(allowed.includes(key), "Unknown or protected field");
    if (Object.hasOwn(ranges, key)) {
      const [min, max] = ranges[key];
      requireValue(
        Number.isFinite(value) &&
          value >= min &&
          value <= max &&
          (key === "latitude" ||
            key === "longitude" ||
            Number.isInteger(value)),
        "Invalid " + key,
      );
    } else
      requireValue(
        typeof value === "string" && value.length <= 5000,
        "Invalid " + key,
      );
  }
  const row = { ...previous, ...body };
  requireValue(statuses.split(" ").includes(row.status), "Invalid status");
  for (const key of (required + geo).split(" "))
    requireValue(row[key] != null && String(row[key]).trim(), "Missing " + key);
  if (row.image_url) requireValue(image.test(row.image_url), "Invalid image");
}
export function checkInput(prompt, files, schema) {
  requireValue(
    typeof prompt === "string" && prompt.trim() && prompt.length <= 30000,
    "Check the prompt length",
  );
  requireValue(
    Array.isArray(files) &&
      files.length <= 4 &&
      files.every((x) => typeof x === "string" && image.test(x)),
    "Use uploaded images only",
  );
  if (schema)
    requireValue(
      schema.type === "object" &&
        schema.properties &&
        JSON.stringify(schema).length <= 5000,
      "Invalid schema",
    );
}
export function checkOutput(value, schema) {
  for (const [key, rule] of Object.entries(schema.properties)) {
    const field = value[key];
    requireValue(Object.hasOwn(value, key));
    if (rule.type === "array")
      requireValue(
        Array.isArray(field) && field.every((x) => typeof x === "string"),
      );
    else if (rule.type === "number") {
      requireValue(Number.isFinite(field) && field >= 0);
      if (/percent|confidence|risk_score|ai_priority/.test(key))
        requireValue(field <= 100);
    } else
      requireValue(
        ["string", "boolean"].includes(rule.type) && typeof field === rule.type,
      );
  }
  return value;
}
