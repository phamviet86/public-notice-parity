import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const cli = new URL("../dist/cli.js", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "notice-parity-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const file = (name: string, text: string) => { const p = join(dir, name); writeFileSync(p, text); return p; };
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

const en = file("en.txt", "The office is open on 9 March 2027 at 3 p.m.");
const es = file("es.txt", "La oficina abre el 9 de marzo de 2027 a las 15:00 para usted.");
const fr = file("fr.txt", "Le bureau est ouvert le 9 mars 2027 à 16 h pour vous.");
const vague = file("vague.en.txt", "The office is open on 03/04/2027 for you.");
const copied = file("copied.es.txt", "La oficina abre el 03/04/2027 para usted.");

test("exit 0 for a match", () => {
  const r = run("check", en, es);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /It|This checks facts, not meaning/);
});

test("exit 1 for a mismatch, with stable JSON", () => {
  const r = run("check", en, es, fr, "--json");
  assert.equal(r.status, 1);
  const j = JSON.parse(r.stdout);
  assert.deepEqual(Object.keys(j), ["schema", "status", "source", "versions", "summary", "rows", "warnings", "fixes", "disclaimer"]);
  assert.deepEqual(Object.keys(j.rows[0]), ["id", "type", "count", "odd", "resolvedBy", "message", "status", "value", "cells"]);
  assert.deepEqual([j.schema, j.status, j.fixes[0].version, j.fixes[0].expected], ["notice-parity/1", "mismatch", 2, "15:00"]);
});

test("source by position and by name", () => {
  for (const s of ["3", "fr.txt"]) assert.equal(JSON.parse(run("check", en, es, fr, "--json", "--source", s).stdout).source, 2);
});

test("ambiguous facts exit 0, or 1 with --strict", () => {
  assert.equal(run("check", vague, copied).status, 0);
  assert.match(run("check", vague, copied).stdout, /AMBIGUOUS/);
  assert.equal(run("check", vague, copied, "--strict").status, 1);
});

test("exit 2 for errors", () => {
  for (const args of [[], ["check", en], ["check", en, join(dir, "none.txt")], ["check", en, es, "--lang", "en"], ["check", en, es, "--lang", "en,xx"],
    ["check", en, es, "--date", "soon"], ["check", en, es, "--source", "9"], ["check", en, es, "--wat"], ["wat"], ["check", en, file("empty.txt", " \n")],
    ["check", file("a.txt", "Hello to you and the world"), file("b.txt", "Bonjour le monde et vous")]]) {
    assert.equal(run(...args).status, 2, args.join(" "));
  }
  const j = run("check", en, "missing.txt", "--json");
  assert.equal(JSON.parse(j.stdout).status, "error");
  assert.match(j.stderr, /not found/);
});

test("help, version and languages exit 0", () => {
  for (const a of ["--help", "--version", "languages"]) assert.equal(run(a).status, 0);
});
