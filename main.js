/*!
# Third-party notices

## ignore

Copyright (c) 2013 Kael Zhang <i@kael.me>, contributors
http://kael.me/

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## node-diff3

### The MIT License (MIT)

diff function extracted from Project Synchrotron.

For more detail please visit:
- https://leastfixedpoint.com/tonyg/kcbbs/projects/synchrotron.html
- https://github.com/tonyg/synchrotron

Copyright (c) 2006, 2008 Tony Garnock-Jones &lt;tonyg@lshift.net&gt;<br/>
Copyright (c) 2006, 2008 LShift Ltd. &lt;query@lshift.net&gt;<br/>
Copyright (c) 2019-2026 Bryan Housel &lt;bhousel@gmail.com&gt;<br/>

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation files
(the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of the Software,
and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS
BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN
ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// node_modules/ignore/index.js
var require_ignore = __commonJS({
  "node_modules/ignore/index.js"(exports, module2) {
    function makeArray(subject) {
      return Array.isArray(subject) ? subject : [subject];
    }
    var EMPTY = "";
    var SPACE = " ";
    var ESCAPE = "\\";
    var REGEX_TEST_BLANK_LINE = /^\s+$/;
    var REGEX_INVALID_TRAILING_BACKSLASH = /(?:[^\\]|^)\\$/;
    var REGEX_REPLACE_LEADING_EXCAPED_EXCLAMATION = /^\\!/;
    var REGEX_REPLACE_LEADING_EXCAPED_HASH = /^\\#/;
    var REGEX_SPLITALL_CRLF = /\r?\n/g;
    var REGEX_TEST_INVALID_PATH = /^\.*\/|^\.+$/;
    var SLASH = "/";
    var TMP_KEY_IGNORE = "node-ignore";
    if (typeof Symbol !== "undefined") {
      TMP_KEY_IGNORE = /* @__PURE__ */ Symbol.for("node-ignore");
    }
    var KEY_IGNORE = TMP_KEY_IGNORE;
    var define = (object, key, value) => Object.defineProperty(object, key, { value });
    var REGEX_REGEXP_RANGE = /([0-z])-([0-z])/g;
    var RETURN_FALSE = () => false;
    var sanitizeRange = (range) => range.replace(
      REGEX_REGEXP_RANGE,
      (match, from, to) => from.charCodeAt(0) <= to.charCodeAt(0) ? match : EMPTY
    );
    var cleanRangeBackSlash = (slashes) => {
      const { length } = slashes;
      return slashes.slice(0, length - length % 2);
    };
    var REPLACERS = [
      [
        // remove BOM
        // TODO:
        // Other similar zero-width characters?
        /^\uFEFF/,
        () => EMPTY
      ],
      // > Trailing spaces are ignored unless they are quoted with backslash ("\")
      [
        // (a\ ) -> (a )
        // (a  ) -> (a)
        // (a ) -> (a)
        // (a \ ) -> (a  )
        /((?:\\\\)*?)(\\?\s+)$/,
        (_, m1, m2) => m1 + (m2.indexOf("\\") === 0 ? SPACE : EMPTY)
      ],
      // replace (\ ) with ' '
      // (\ ) -> ' '
      // (\\ ) -> '\\ '
      // (\\\ ) -> '\\ '
      [
        /(\\+?)\s/g,
        (_, m1) => {
          const { length } = m1;
          return m1.slice(0, length - length % 2) + SPACE;
        }
      ],
      // Escape metacharacters
      // which is written down by users but means special for regular expressions.
      // > There are 12 characters with special meanings:
      // > - the backslash \,
      // > - the caret ^,
      // > - the dollar sign $,
      // > - the period or dot .,
      // > - the vertical bar or pipe symbol |,
      // > - the question mark ?,
      // > - the asterisk or star *,
      // > - the plus sign +,
      // > - the opening parenthesis (,
      // > - the closing parenthesis ),
      // > - and the opening square bracket [,
      // > - the opening curly brace {,
      // > These special characters are often called "metacharacters".
      [
        /[\\$.|*+(){^]/g,
        (match) => `\\${match}`
      ],
      [
        // > a question mark (?) matches a single character
        /(?!\\)\?/g,
        () => "[^/]"
      ],
      // leading slash
      [
        // > A leading slash matches the beginning of the pathname.
        // > For example, "/*.c" matches "cat-file.c" but not "mozilla-sha1/sha1.c".
        // A leading slash matches the beginning of the pathname
        /^\//,
        () => "^"
      ],
      // replace special metacharacter slash after the leading slash
      [
        /\//g,
        () => "\\/"
      ],
      [
        // > A leading "**" followed by a slash means match in all directories.
        // > For example, "**/foo" matches file or directory "foo" anywhere,
        // > the same as pattern "foo".
        // > "**/foo/bar" matches file or directory "bar" anywhere that is directly
        // >   under directory "foo".
        // Notice that the '*'s have been replaced as '\\*'
        /^\^*\\\*\\\*\\\//,
        // '**/foo' <-> 'foo'
        () => "^(?:.*\\/)?"
      ],
      // starting
      [
        // there will be no leading '/'
        //   (which has been replaced by section "leading slash")
        // If starts with '**', adding a '^' to the regular expression also works
        /^(?=[^^])/,
        function startingReplacer() {
          return !/\/(?!$)/.test(this) ? "(?:^|\\/)" : "^";
        }
      ],
      // two globstars
      [
        // Use lookahead assertions so that we could match more than one `'/**'`
        /\\\/\\\*\\\*(?=\\\/|$)/g,
        // Zero, one or several directories
        // should not use '*', or it will be replaced by the next replacer
        // Check if it is not the last `'/**'`
        (_, index, str) => index + 6 < str.length ? "(?:\\/[^\\/]+)*" : "\\/.+"
      ],
      // normal intermediate wildcards
      [
        // Never replace escaped '*'
        // ignore rule '\*' will match the path '*'
        // 'abc.*/' -> go
        // 'abc.*'  -> skip this rule,
        //    coz trailing single wildcard will be handed by [trailing wildcard]
        /(^|[^\\]+)(\\\*)+(?=.+)/g,
        // '*.js' matches '.js'
        // '*.js' doesn't match 'abc'
        (_, p1, p2) => {
          const unescaped = p2.replace(/\\\*/g, "[^\\/]*");
          return p1 + unescaped;
        }
      ],
      [
        // unescape, revert step 3 except for back slash
        // For example, if a user escape a '\\*',
        // after step 3, the result will be '\\\\\\*'
        /\\\\\\(?=[$.|*+(){^])/g,
        () => ESCAPE
      ],
      [
        // '\\\\' -> '\\'
        /\\\\/g,
        () => ESCAPE
      ],
      [
        // > The range notation, e.g. [a-zA-Z],
        // > can be used to match one of the characters in a range.
        // `\` is escaped by step 3
        /(\\)?\[([^\]/]*?)(\\*)($|\])/g,
        (match, leadEscape, range, endEscape, close) => leadEscape === ESCAPE ? `\\[${range}${cleanRangeBackSlash(endEscape)}${close}` : close === "]" ? endEscape.length % 2 === 0 ? `[${sanitizeRange(range)}${endEscape}]` : "[]" : "[]"
      ],
      // ending
      [
        // 'js' will not match 'js.'
        // 'ab' will not match 'abc'
        /(?:[^*])$/,
        // WTF!
        // https://git-scm.com/docs/gitignore
        // changes in [2.22.1](https://git-scm.com/docs/gitignore/2.22.1)
        // which re-fixes #24, #38
        // > If there is a separator at the end of the pattern then the pattern
        // > will only match directories, otherwise the pattern can match both
        // > files and directories.
        // 'js*' will not match 'a.js'
        // 'js/' will not match 'a.js'
        // 'js' will match 'a.js' and 'a.js/'
        (match) => /\/$/.test(match) ? `${match}$` : `${match}(?=$|\\/$)`
      ],
      // trailing wildcard
      [
        /(\^|\\\/)?\\\*$/,
        (_, p1) => {
          const prefix = p1 ? `${p1}[^/]+` : "[^/]*";
          return `${prefix}(?=$|\\/$)`;
        }
      ]
    ];
    var regexCache = /* @__PURE__ */ Object.create(null);
    var makeRegex = (pattern, ignoreCase) => {
      let source = regexCache[pattern];
      if (!source) {
        source = REPLACERS.reduce(
          (prev, [matcher, replacer]) => prev.replace(matcher, replacer.bind(pattern)),
          pattern
        );
        regexCache[pattern] = source;
      }
      return ignoreCase ? new RegExp(source, "i") : new RegExp(source);
    };
    var isString = (subject) => typeof subject === "string";
    var checkPattern = (pattern) => pattern && isString(pattern) && !REGEX_TEST_BLANK_LINE.test(pattern) && !REGEX_INVALID_TRAILING_BACKSLASH.test(pattern) && pattern.indexOf("#") !== 0;
    var splitPattern = (pattern) => pattern.split(REGEX_SPLITALL_CRLF);
    var IgnoreRule = class {
      constructor(origin, pattern, negative, regex) {
        this.origin = origin;
        this.pattern = pattern;
        this.negative = negative;
        this.regex = regex;
      }
    };
    var createRule = (pattern, ignoreCase) => {
      const origin = pattern;
      let negative = false;
      if (pattern.indexOf("!") === 0) {
        negative = true;
        pattern = pattern.substr(1);
      }
      pattern = pattern.replace(REGEX_REPLACE_LEADING_EXCAPED_EXCLAMATION, "!").replace(REGEX_REPLACE_LEADING_EXCAPED_HASH, "#");
      const regex = makeRegex(pattern, ignoreCase);
      return new IgnoreRule(
        origin,
        pattern,
        negative,
        regex
      );
    };
    var throwError = (message, Ctor) => {
      throw new Ctor(message);
    };
    var checkPath = (path, originalPath, doThrow) => {
      if (!isString(path)) {
        return doThrow(
          `path must be a string, but got \`${originalPath}\``,
          TypeError
        );
      }
      if (!path) {
        return doThrow(`path must not be empty`, TypeError);
      }
      if (checkPath.isNotRelative(path)) {
        const r = "`path.relative()`d";
        return doThrow(
          `path should be a ${r} string, but got "${originalPath}"`,
          RangeError
        );
      }
      return true;
    };
    var isNotRelative = (path) => REGEX_TEST_INVALID_PATH.test(path);
    checkPath.isNotRelative = isNotRelative;
    checkPath.convert = (p) => p;
    var Ignore = class {
      constructor({
        ignorecase = true,
        ignoreCase = ignorecase,
        allowRelativePaths = false
      } = {}) {
        define(this, KEY_IGNORE, true);
        this._rules = [];
        this._ignoreCase = ignoreCase;
        this._allowRelativePaths = allowRelativePaths;
        this._initCache();
      }
      _initCache() {
        this._ignoreCache = /* @__PURE__ */ Object.create(null);
        this._testCache = /* @__PURE__ */ Object.create(null);
      }
      _addPattern(pattern) {
        if (pattern && pattern[KEY_IGNORE]) {
          this._rules = this._rules.concat(pattern._rules);
          this._added = true;
          return;
        }
        if (checkPattern(pattern)) {
          const rule = createRule(pattern, this._ignoreCase);
          this._added = true;
          this._rules.push(rule);
        }
      }
      // @param {Array<string> | string | Ignore} pattern
      add(pattern) {
        this._added = false;
        makeArray(
          isString(pattern) ? splitPattern(pattern) : pattern
        ).forEach(this._addPattern, this);
        if (this._added) {
          this._initCache();
        }
        return this;
      }
      // legacy
      addPattern(pattern) {
        return this.add(pattern);
      }
      //          |           ignored : unignored
      // negative |   0:0   |   0:1   |   1:0   |   1:1
      // -------- | ------- | ------- | ------- | --------
      //     0    |  TEST   |  TEST   |  SKIP   |    X
      //     1    |  TESTIF |  SKIP   |  TEST   |    X
      // - SKIP: always skip
      // - TEST: always test
      // - TESTIF: only test if checkUnignored
      // - X: that never happen
      // @param {boolean} whether should check if the path is unignored,
      //   setting `checkUnignored` to `false` could reduce additional
      //   path matching.
      // @returns {TestResult} true if a file is ignored
      _testOne(path, checkUnignored) {
        let ignored = false;
        let unignored = false;
        this._rules.forEach((rule) => {
          const { negative } = rule;
          if (unignored === negative && ignored !== unignored || negative && !ignored && !unignored && !checkUnignored) {
            return;
          }
          const matched = rule.regex.test(path);
          if (matched) {
            ignored = !negative;
            unignored = negative;
          }
        });
        return {
          ignored,
          unignored
        };
      }
      // @returns {TestResult}
      _test(originalPath, cache, checkUnignored, slices) {
        const path = originalPath && checkPath.convert(originalPath);
        checkPath(
          path,
          originalPath,
          this._allowRelativePaths ? RETURN_FALSE : throwError
        );
        return this._t(path, cache, checkUnignored, slices);
      }
      _t(path, cache, checkUnignored, slices) {
        if (path in cache) {
          return cache[path];
        }
        if (!slices) {
          slices = path.split(SLASH);
        }
        slices.pop();
        if (!slices.length) {
          return cache[path] = this._testOne(path, checkUnignored);
        }
        const parent = this._t(
          slices.join(SLASH) + SLASH,
          cache,
          checkUnignored,
          slices
        );
        return cache[path] = parent.ignored ? parent : this._testOne(path, checkUnignored);
      }
      ignores(path) {
        return this._test(path, this._ignoreCache, false).ignored;
      }
      createFilter() {
        return (path) => !this.ignores(path);
      }
      filter(paths) {
        return makeArray(paths).filter(this.createFilter());
      }
      // @returns {TestResult}
      test(path) {
        return this._test(path, this._testCache, true);
      }
    };
    var factory = (options) => new Ignore(options);
    var isPathValid = (path) => checkPath(path && checkPath.convert(path), path, RETURN_FALSE);
    factory.isPathValid = isPathValid;
    factory.default = factory;
    module2.exports = factory;
    if (
      // Detect `process` so that it can run in browsers.
      typeof process !== "undefined" && (process.env && process.env.IGNORE_TEST_WIN32 || process.platform === "win32")
    ) {
      const makePosix = (str) => /^\\\\\?\\/.test(str) || /["<>|\u0000-\u001F]+/u.test(str) ? str : str.replace(/\\/g, "/");
      checkPath.convert = makePosix;
      const REGIX_IS_WINDOWS_PATH_ABSOLUTE = /^[a-z]:\//i;
      checkPath.isNotRelative = (path) => REGIX_IS_WINDOWS_PATH_ABSOLUTE.test(path) || isNotRelative(path);
    }
  }
});

// src/sync/model.ts
async function blobId(data) {
  const prefix = encode("blob " + data.length + "\0");
  const bytes = new Uint8Array(prefix.length + data.length);
  bytes.set(prefix);
  bytes.set(data, prefix.length);
  const hash = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(
    new Uint8Array(hash),
    (b) => b.toString(16).padStart(2, "0")
  ).join("");
}
function defaults2(configDir) {
  return {
    enabled: false,
    engine: "api",
    repo: "",
    branch: "main",
    secret: "",
    mobileData: false,
    minutes: 5,
    timeout: 10,
    binding: "",
    client: "",
    rules: [
      ".trash/",
      ".DS_Store",
      configDir + "/workspace*.json",
      configDir + "/plugins/",
      configDir + "/community-plugins.json",
      configDir + "/core-plugins*.json",
      configDir + "/app.json",
      configDir + "/appearance.json",
      ".env",
      ".env.*"
    ].join("\n")
  };
}
function paddedPath(path) {
  return path.split("/").some((part) => part.trim() !== part);
}
function validPath(path) {
  if (!path || /[\\:\r\n]/.test(path) || path.includes("\0") || path.split("/").some(
    (p) => !p || p === "." || p === ".." || p.endsWith(".") || p !== p.trim()
  ))
    throw Error("\u4E0D\u652F\u6301\u7684\u6587\u4EF6\u8DEF\u5F84\uFF1A" + path);
}
function protectedPath(path) {
  return /(^|\/)(?:\.git|\.daily-folio-sync|\.obsidian-git|\.ssh)(?:\/|$)/i.test(
    path
  ) || /(^|\/)(?:plugins\/daily-folio\/data|secrets)\.json$/i.test(path);
}
function exclusions(rules, files) {
  const extra = (0, import_ignore.default)().add(rules);
  const nested = [...files].map(([dir, content]) => ({
    dir,
    matcher: (0, import_ignore.default)().add(content)
  }));
  return (path, tracked) => {
    if (protectedPath(path)) return true;
    validPath(path);
    if (extra.ignores(path)) return true;
    if (tracked) return false;
    return nested.some(
      ({ dir, matcher }) => path.startsWith(dir) && matcher.ignores(path.slice(dir.length))
    );
  };
}
var import_ignore, encode, decode, emptyState, Timeout, AuthError, Paused, RetryAfter;
var init_model = __esm({
  "src/sync/model.ts"() {
    "use strict";
    import_ignore = __toESM(require_ignore());
    encode = (s) => new TextEncoder().encode(s);
    decode = (b) => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(b);
    emptyState = () => ({
      base: /* @__PURE__ */ new Map(),
      conflicts: /* @__PURE__ */ new Map(),
      stamps: /* @__PURE__ */ new Map()
    });
    Timeout = class extends Error {
      constructor(detail = "") {
        super("\u8FDE\u63A5\u8D85\u65F6\uFF0C\u672C\u5730\u4FEE\u6539\u5DF2\u4FDD\u7559" + detail);
      }
    };
    AuthError = class extends Error {
    };
    Paused = class extends Error {
    };
    RetryAfter = class extends Error {
      constructor(until) {
        super("GitHub \u8BF7\u6C42\u53D7\u9650\uFF0C\u7A0D\u540E\u81EA\u52A8\u91CD\u8BD5");
        this.until = until;
      }
    };
  }
});

// src/git.ts
var git_exports = {};
__export(git_exports, {
  createGit: () => createGit
});
function createGit(Platform3, timeout = 10, check = () => {
}) {
  async function tools() {
    if (Platform3.isDesktop) {
      const [{ execFile }, fs, path] = await Promise.all([
        Promise.resolve().then(() => __toESM(require("node:child_process"))),
        Promise.resolve().then(() => __toESM(require("node:fs/promises"))),
        Promise.resolve().then(() => __toESM(require("node:path")))
      ]);
      return { execFile, fs, path };
    }
    throw Error("Git \u4EC5\u652F\u6301\u684C\u9762\u7AEF");
  }
  async function run(cwd, args, input, index) {
    const { execFile } = await tools();
    check();
    return new Promise((resolve, reject) => {
      const env = {
        ...process.env,
        GIT_TERMINAL_PROMPT: "0",
        LC_MESSAGES: "C",
        ...index ? { GIT_INDEX_FILE: index } : {}
      };
      const child = execFile(
        "git",
        ["--literal-pathspecs", ...args],
        {
          cwd,
          env,
          encoding: "buffer",
          timeout: timeout * 1e3,
          maxBuffer: 110 * 1024 * 1024
        },
        (error, out, stderr) => {
          if (error?.code === 1 && args[0] === "config" && args[1] === "--get-all" && !stderr.length) {
            resolve(new Uint8Array());
            return;
          }
          if (error) {
            const diagnostic = decode(new Uint8Array(stderr));
            let message = "Git " + args[0] + " \u5931\u8D25\uFF08" + String(error.code) + "\uFF09";
            if (error.code === "ENOENT")
              message = "\u672A\u627E\u5230\u7CFB\u7EDF Git \u6216\u7B14\u8BB0\u5E93\u8DEF\u5F84\uFF0C\u8BF7\u68C0\u67E5 Git \u5B89\u88C5\u548C Obsidian \u7684 PATH";
            else if (/dubious ownership/i.test(diagnostic))
              message = "Git \u62D2\u7EDD\u8BBF\u95EE\uFF0C\u8BF7\u6838\u5BF9\u7B14\u8BB0\u5E93\u76EE\u5F55\u7684\u6240\u6709\u8005";
            else if (/bad config|invalid config/i.test(diagnostic) || args[0] === "config")
              message = "\u65E0\u6CD5\u8BFB\u53D6 Git \u914D\u7F6E\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6587\u4EF6\u683C\u5F0F\u548C\u8BBF\u95EE\u6743\u9650";
            else if (args[0] === "symbolic-ref" && error.code === 1)
              message = "\u5F53\u524D\u5904\u4E8E\u5206\u79BB HEAD\uFF0C\u8BF7\u5148\u5207\u6362\u5230\u8981\u540C\u6B65\u7684\u5206\u652F";
            else if (/couldn't find remote ref/i.test(diagnostic))
              message = "\u8FDC\u7AEF\u6CA1\u6709\u540C\u540D\u5206\u652F\uFF0C\u8BF7\u5148\u7528 Git \u63A8\u9001\u6216\u5207\u6362\u5206\u652F";
            else if (/permission denied|authentication failed|could not read username/i.test(
              diagnostic
            ))
              message += "\uFF0C\u8BF7\u68C0\u67E5\u672C\u673A Git \u51ED\u636E\u6216 SSH \u5BC6\u94A5";
            else if (/connection closed|connection reset|could not resolve|timed out|failed to connect/i.test(
              diagnostic
            ))
              message += "\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u548C\u4EE3\u7406\u8FDE\u63A5";
            reject(error.killed ? new Timeout() : Error(message));
          } else resolve(new Uint8Array(out));
        }
      );
      child.stdin?.on("error", () => {
      }).end(input);
    });
  }
  async function git(cwd, ...args) {
    return decode(await run(cwd, args)).trimEnd();
  }
  async function identity(root) {
    const g = (...args) => git(root, ...args);
    if (await g("rev-parse", "--show-prefix"))
      throw Error("\u4EC5\u652F\u6301\u5E93\u6839\u76EE\u5F55\u4ED3\u5E93");
    const ref = await g("symbolic-ref", "--quiet", "HEAD");
    if (!ref.startsWith("refs/heads/")) throw Error("\u8BF7\u5207\u6362\u5230\u672C\u5730\u5206\u652F");
    const branch = ref.slice("refs/heads/".length);
    const remotes = (await g("remote")).split(/\r?\n/).filter(Boolean);
    if (!remotes.length)
      throw Error("\u5F53\u524D\u4ED3\u5E93\u5C1A\u672A\u6DFB\u52A0\u8FDC\u7AEF\uFF0C\u8BF7\u5148\u7528 Git \u6DFB\u52A0 GitHub \u8FDC\u7AEF");
    if (!(await g("for-each-ref", "--format=%(refname)", ref)).split("\n").includes(ref))
      throw Error("\u5F53\u524D\u5206\u652F\u8FD8\u6CA1\u6709\u63D0\u4EA4\uFF0C\u8BF7\u5148\u5B8C\u6210\u9996\u6B21\u63D0\u4EA4");
    const key = "branch." + branch;
    const configured = await g("config", "--get-all", key + ".remote");
    const merge = await g("config", "--get-all", key + ".merge");
    if (!configured && remotes.length !== 1)
      throw Error("\u4ED3\u5E93\u6709\u591A\u4E2A\u8FDC\u7AEF\uFF0C\u8BF7\u5148\u4E3A\u5F53\u524D\u5206\u652F\u8BBE\u7F6E\u540C\u540D\u4E0A\u6E38");
    const remote = configured || remotes[0];
    if (!remotes.includes(remote) || remote.startsWith("-") || remote === ".")
      throw Error("\u5F53\u524D\u5206\u652F\u7684\u8FDC\u7AEF\u65E0\u6548\uFF0C\u8BF7\u91CD\u65B0\u8BBE\u7F6E\u4E0A\u6E38");
    if (merge && merge !== ref) throw Error("\u9700\u8981\u540C\u540D\u4E0A\u6E38\u5206\u652F");
    const url = await g("remote", "get-url", "--push", "--all", remote);
    if (url.includes("\n") || url !== await g("remote", "get-url", remote))
      throw Error("\u9700\u8981\u552F\u4E00\u4E14\u4E00\u81F4\u7684\u540C\u6B65\u5730\u5740");
    if (/:\/\/[^/]*@/.test(url) && !url.startsWith("ssh://git@"))
      throw Error("\u8BF7\u4ECE\u8FDC\u7AEF\u5730\u5740\u79FB\u9664\u5185\u5D4C\u51ED\u636E");
    return { branch, remote, url, inferred: !configured || !merge };
  }
  function repository(root, repo) {
    const g = (...args) => git(root, ...args);
    const modes = /* @__PURE__ */ new Map();
    let localHead = "", gitDir = "";
    async function guard() {
      const current = await identity(root);
      if (current.branch !== repo.branch || current.remote !== repo.remote || current.url !== repo.url || await g("rev-parse", "HEAD") !== localHead)
        throw Error("\u4ED3\u5E93\u6216\u5206\u652F\u5DF2\u53D8\u66F4\uFF0C\u8BF7\u91CD\u65B0\u68C0\u67E5");
      const { fs, path } = await tools();
      for (const name of [
        "MERGE_HEAD",
        "CHERRY_PICK_HEAD",
        "REVERT_HEAD",
        "rebase-merge",
        "rebase-apply",
        "index.lock"
      ]) {
        if (await fs.stat(path.join(gitDir, name)).then(
          () => true,
          (e) => {
            if (e.code !== "ENOENT") throw e;
            return false;
          }
        ))
          throw Error("\u8BF7\u5148\u5B8C\u6210\u5F53\u524D Git \u64CD\u4F5C");
      }
      if (await g("diff", "--cached", "--name-only", "-z"))
        throw Error("\u6709\u5DF2\u6682\u5B58\u4FEE\u6539\uFF0C\u4FDD\u7559\u73B0\u573A\uFF0C\u5B8C\u6210\u63D0\u4EA4\u540E\u518D\u540C\u6B65");
    }
    async function temporary(work) {
      const { fs, path } = await tools();
      const dir = await fs.mkdtemp(path.join(gitDir, "folio-"));
      try {
        return await work(path.join(dir, "index"));
      } finally {
        await fs.rm(dir, { force: true, recursive: true });
      }
    }
    return {
      async snapshot(previous) {
        gitDir = await g("rev-parse", "--absolute-git-dir");
        localHead = await g("rev-parse", "HEAD");
        await guard();
        const tracking = "refs/remotes/" + repo.remote + "/" + repo.branch;
        await g(
          "fetch",
          "--no-tags",
          "--refmap=",
          repo.remote,
          "refs/heads/" + repo.branch + ":" + tracking
        );
        const head = await g("rev-parse", "--verify", tracking);
        if (localHead !== head && await g("merge-base", localHead, head) !== localHead)
          throw Error("\u5B58\u5728\u672C\u673A\u672A\u63A8\u9001\u63D0\u4EA4\u6216\u5206\u53C9\uFF0C\u8BF7\u5148\u7528 Git \u540C\u6B65");
        const readTree = async (revision) => {
          const files2 = /* @__PURE__ */ new Map();
          const links2 = /* @__PURE__ */ new Set();
          for (const row of (await g("ls-tree", "-rz", revision)).split("\0")) {
            if (!row) continue;
            const split = row.indexOf("	"), file = row.slice(split + 1);
            const [mode, , id] = row.slice(0, split).split(" ");
            if (mode === "120000") {
              links2.add(file);
              continue;
            }
            if (!["100644", "100755"].includes(mode))
              throw Error("\u4E0D\u652F\u6301\u7684\u6587\u4EF6\u7C7B\u578B\u6216\u5B50\u6A21\u5757\uFF1A" + file);
            if (revision === head) modes.set(file, mode);
            files2.set(file, id);
          }
          return { files: files2, links: links2 };
        };
        const { files, links } = await readTree(head);
        const checkout = previous || head === localHead ? void 0 : (await readTree(localHead)).files;
        return { head, files, links, checkout };
      },
      read: (id) => run(root, ["cat-file", "blob", id]),
      async publish(head, changes, load, message) {
        await guard();
        return temporary(async (index) => {
          await run(root, ["read-tree", head], void 0, index);
          let rows = "";
          for (const [p, id] of changes) {
            if (id && decode(
              await run(
                root,
                ["hash-object", "-w", "--stdin"],
                await load(p)
              )
            ).trim() !== id)
              throw Error("\u6587\u4EF6\u5DF2\u53D8\u5316");
            rows += (id ? (modes.get(p) ?? "100644") + " " + id : "0 " + "0".repeat(40)) + "	" + p + "\0";
          }
          await run(
            root,
            ["update-index", "-z", "--index-info"],
            encode(rows),
            index
          );
          const tree = decode(
            await run(root, ["write-tree"], void 0, index)
          ).trim();
          const commit = await g(
            "commit-tree",
            tree,
            "-p",
            head,
            "-m",
            message
          );
          await guard();
          await g("push", repo.remote, commit + ":refs/heads/" + repo.branch);
          return commit;
        });
      },
      async finish(head) {
        if (head === localHead) return;
        await guard();
        const { fs, path } = await tools();
        await temporary(async (index) => {
          await run(root, ["read-tree", head], void 0, index);
          const target = path.join(gitDir, "index"), lock = target + ".lock";
          await fs.copyFile(index, lock, fs.constants.COPYFILE_EXCL);
          try {
            if (await g("diff", "--cached", "--name-only", "-z") || await g("symbolic-ref", "HEAD") !== "refs/heads/" + repo.branch)
              throw Error("\u6682\u5B58\u6216\u5206\u652F\u5DF2\u53D8\u66F4");
            await g("update-ref", "refs/heads/" + repo.branch, head, localHead);
            await fs.rename(lock, target);
          } finally {
            await fs.rm(lock, { force: true });
          }
        });
      }
    };
  }
  async function safePath(root, file) {
    const { fs, path } = await tools();
    root = path.resolve(root);
    let full = path.join(root, file);
    while (full !== root) {
      const stat = await fs.lstat(full).catch((e) => {
        if (e.code !== "ENOENT") throw e;
        return null;
      });
      if (stat?.isSymbolicLink()) throw Error("\u8BF7\u79FB\u9664\u7B26\u53F7\u94FE\u63A5\uFF1A" + file);
      const parent = path.dirname(full);
      if (parent === full) throw Error("\u8DEF\u5F84\u8D85\u51FA\u7B14\u8BB0\u5E93");
      full = parent;
    }
  }
  return { git, identity, repository, safePath };
}
var init_git = __esm({
  "src/git.ts"() {
    "use strict";
    init_model();
  }
});

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => DailyFolio
});
module.exports = __toCommonJS(main_exports);
var import_obsidian14 = require("obsidian");

// src/covers.ts
function imagePath(path) {
  return /\.(?:png|jpe?g|webp|avif|gif)$/i.test(path) && !/[\\:|[\]#"]/.test(path) && !Array.from(path).some((c) => c.charCodeAt(0) < 32) && !path.split("/").some((s) => !s || s === "." || s === "..");
}
function metadata(raw) {
  if (!/^---[ \t]*(?:\r?\n|$)/.test(raw)) return "";
  return raw.match(
    /^---[ \t]*\r?\n[\s\S]*?^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m
  )?.[0] ?? null;
}
function fields(meta) {
  return Array.from(
    meta.matchAll(
      /^[ \t]*(?:folio-cover|'folio-cover'|"folio-cover")[ \t]*:[^\n]*\n/gm
    )
  );
}
function link(line) {
  const value = line.slice(line.indexOf(":") + 1).trim();
  const path = value.match(/^(["']?)\[\[([^\]]+)\]\]\1$/)?.[2];
  return path && imagePath(path) ? path : "";
}
function coverOf(raw) {
  const first = fields(metadata(raw) || "")[0];
  return first && !/^\s/.test(first[0]) ? link(first[0]) : "";
}
function withCover(raw, path) {
  if (path && !imagePath(path))
    throw Error("\u8BF7\u9009\u62E9\u5E93\u5185\u56FE\u7247\uFF0C\u6587\u4EF6\u540D\u4E0D\u80FD\u5305\u542B\u53CC\u94FE\u7279\u6B8A\u7B26\u53F7");
  const meta = metadata(raw);
  if (meta === null || raw.startsWith("\uFEFF"))
    throw Error("\u8BF7\u5148\u68C0\u67E5\u65E5\u8BB0\u5F00\u5934\u7684\u5C5E\u6027\u533A");
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const line = path ? "folio-cover: " + JSON.stringify("[[" + path + "]]") + nl : "";
  if (!meta) return line ? "---" + nl + line + "---" + nl + raw : raw;
  const matches2 = fields(meta);
  const field2 = matches2[0];
  if (matches2.length > 1 || field2 && (/^\s/.test(field2[0]) || !link(field2[0])))
    throw Error("\u65E0\u6CD5\u5B89\u5168\u4FEE\u6539 folio-cover\uFF0C\u8BF7\u5728\u539F\u6587\u68C0\u67E5\u8BE5\u5C5E\u6027");
  const start = field2?.index ?? meta.indexOf("\n") + 1;
  const end = start + (field2?.[0].length || 0);
  return raw.slice(0, start) + line + raw.slice(end);
}

// src/catalog.ts
var import_obsidian = require("obsidian");

// src/core.ts
var pad = (n) => String(n).padStart(2, "0");
function day(t = /* @__PURE__ */ new Date()) {
  return [t.getFullYear(), pad(t.getMonth() + 1), pad(t.getDate())].join("-");
}
var dateOf = (d) => /* @__PURE__ */ new Date(d + "T12:00:00");
var valid = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && day(dateOf(d)) === d;
function shift(d, by) {
  const t = dateOf(d);
  t.setDate(t.getDate() + by);
  return day(t);
}
function weekStart(d) {
  return shift(d, -((dateOf(d).getDay() + 6) % 7));
}
function historyDates(date, dates, around = false) {
  if (!around)
    return dates.filter((d) => d < date && d.slice(4) === date.slice(4));
  const available = new Set(dates);
  const year = Number(date.slice(0, 4));
  const anchors = new Set(
    dates.flatMap((d) => {
      const y = Number(d.slice(0, 4));
      return [y - 1, y, y + 1];
    })
  );
  const found = /* @__PURE__ */ new Set();
  for (const y of anchors) {
    if (y >= year) continue;
    const anniversary = y + date.slice(4);
    const center = valid(anniversary) ? anniversary : y + "-02-28";
    for (let offset = -3; offset <= 3; offset++) {
      const d = shift(center, offset);
      if (d < date && available.has(d)) found.add(d);
    }
  }
  return [...found].sort().reverse();
}
function heatWindow(today, selected) {
  const end = shift(weekStart(today), 6);
  const start = shift(end, -139);
  const first = selected < start || selected > end ? shift(weekStart(selected), -133) : start;
  return Array.from({ length: 140 }, (_, i) => shift(first, i));
}
function checkFolder(f) {
  return f.length > 0 && f.split("/").every(
    (x) => x.trim() === x && !!x && !x.startsWith(".") && !/[\\:*?"<>|]/.test(x) && !Array.from(x).some((c) => c.charCodeAt(0) < 32)
  );
}
var defaults = [];
function label(s) {
  return s.trim().replace(/^##\s+/, "").replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u, "").replace(/^\[\[([^|\]]+)(?:\|[^\]]+)?\]\]$/, "$1").trim();
}
function sectionsOf(input) {
  const list = input.split(/\r?\n/).map((s) => s.trim().replace(/^##\s+/, "")).filter(Boolean);
  const names = list.map(label);
  if (names.some((s) => !s || /^#|^历史上的今天$|<%|\{\{/.test(s)) || new Set(names).size !== list.length)
    throw Error("\u8BF7\u586B\u5199\u4E0D\u91CD\u590D\u7684\u4E8C\u7EA7\u6807\u9898\uFF0C\u6BCF\u884C\u4E00\u4E2A\uFF0C\u4E0D\u542B\u811A\u672C\u6216\u5386\u53F2\u4E0A\u7684\u4ECA\u5929");
  return list;
}
function aliasesOf(input, names) {
  const current = new Set(names.map(label));
  const used = new Set(current);
  const aliases = [];
  for (const line of input.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const split = Array.from(line.matchAll(/=/g)).find(
      ({ index }) => current.has(label(line.slice(0, index)))
    )?.index;
    if (split === void 0)
      throw Error("\u8BF7\u6309\u300C\u5F53\u524D\u680F\u76EE = \u65E7\u6807\u9898\u300D\u586B\u5199\uFF0C\u6BCF\u884C\u4E00\u6761");
    const section = label(line.slice(0, split));
    const alias = line.slice(split + 1).trim();
    const old = label(alias);
    if (!old) throw Error("\u8BF7\u6309\u300C\u5F53\u524D\u680F\u76EE = \u65E7\u6807\u9898\u300D\u586B\u5199\uFF0C\u6BCF\u884C\u4E00\u6761");
    if (used.has(old) || old === "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929")
      throw Error("\u65E7\u6807\u9898\u91CD\u590D\u6216\u5DF2\u7528\u4F5C\u680F\u76EE\uFF1A" + old);
    used.add(old);
    aliases.push([section, alias]);
  }
  return aliases;
}
function builtinFor(names) {
  if (!names.length) return "";
  return [
    "---",
    "type: \u65E5\u8BB0",
    "date: {{date}}",
    "weather:",
    "---",
    "",
    ...names.map((s) => "## " + s + "\n"),
    ""
  ].join("\n");
}
function template(raw, d) {
  if (!valid(d)) throw Error("\u65E5\u671F\u65E0\u6548");
  const issues = /* @__PURE__ */ new Map();
  const source = raw.replace(/\r\n?/g, "\n");
  const macros = /* @__PURE__ */ new Set();
  for (const match of source.matchAll(/<%((?:(?!<%|%>)[\s\S])*)%>/g)) {
    if (/^[-_+]?\s*(?:tp\.\w|\*\s*\S|await\s+\S)/.test(match[1]))
      macros.add(match.index);
  }
  let offset = 0;
  let fence = "";
  for (const [i, line] of source.split("\n").entries()) {
    const delimiter = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    const example = fence || delimiter || /`|示例|例子|例如|样例|(?:^|\s)examples?\s*[:：]/i.test(line);
    if (delimiter) {
      if (!fence) fence = delimiter;
      else if (delimiter.startsWith(fence) && line.trim() === delimiter)
        fence = "";
    }
    const add = (message) => {
      const lines = issues.get(message) ?? [];
      if (lines[lines.length - 1] !== i + 1) lines.push(i + 1);
      issues.set(message, lines);
    };
    const ambiguous = "\u53D1\u73B0\u53D7\u9650\u6807\u8BB0\uFF0C\u793A\u4F8B\u4E5F\u4F1A\u89E6\u53D1\u3002\u8BF7\u5728\u526F\u672C\u4E2D\u8F6C\u4E49\u6216\u6539\u5199\u540E\u91CD\u8BD5\u3002";
    const suffix = "\uFF0C\u62FE\u65E5\u65E0\u6CD5\u5957\u7528\u3002\u8BF7\u4FDD\u7559\u539F\u4EF6\uFF0C\u53E6\u5B58\u9759\u6001\u526F\u672C\u3002\u4EC5\u65E5\u8BB0\u65E5\u671F\u53EF\u6539\u7528 {{date}}\u3002\u539F\u8BBE\u7F6E\u5DF2\u4FDD\u7559\u3002";
    for (const marker2 of line.matchAll(/<%/g)) {
      add(
        !example && macros.has(offset + marker2.index) ? "\u542B Templater \u6807\u8BB0" + suffix : ambiguous
      );
    }
    offset += line.length + 1;
    if (/<\/?script\b/i.test(line))
      add(example ? ambiguous : "\u542B script \u811A\u672C\u6807\u8BB0" + suffix);
    const rest = line.replaceAll("{{date}}", "");
    if (/\{\{|\}\}/.test(rest))
      add(
        !example && /\{\{[^{}]+\}\}/.test(rest) ? "\u542B\u4E0D\u652F\u6301\u7684\u53CC\u82B1\u62EC\u53F7\u53D8\u91CF" + suffix : ambiguous
      );
  }
  if (issues.size)
    throw Error(
      Array.from(
        issues,
        ([message, lines]) => "\u7B2C " + lines.join("\u3001") + " \u884C" + message
      ).join("\n")
    );
  return raw.replaceAll("{{date}}", d);
}
function scan(raw, names = defaults) {
  const lines = [];
  const normalized = names.map(label);
  let yaml = false, fence = "", section = -1;
  for (const m of raw.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    const text = m[0].trim(), index = m.index;
    if (!index && text === "---") {
      yaml = true;
      continue;
    }
    if (yaml) {
      if (text === "---" || text === "...") yaml = false;
      continue;
    }
    if (fence) {
      if (text.length >= fence.length && text.split("").every((c) => c === fence[0]))
        fence = "";
      continue;
    }
    const block = text.match(/^(`{3,}|~{3,})/);
    if (block) {
      fence = block[1];
      continue;
    }
    const heading = /^#{1,2}\s/.test(m[0]);
    if (heading)
      section = text.startsWith("## ") ? normalized.indexOf(label(text)) : -1;
    lines.push({ text, index, end: index + m[0].length, section, heading });
  }
  return { lines, unsafe: !!(yaml || fence) };
}
function append(raw, section, input, names = defaults) {
  const headings = names.map((s) => "## " + s);
  const body = !names.length && section === 0;
  if (!input.trim() || !body && !headings[section]) throw Error("\u8BF7\u8F93\u5165\u5185\u5BB9");
  const { lines, unsafe } = scan(raw, names);
  const targets = lines.filter((l) => l.heading && l.section === section);
  if (unsafe || targets.length > 1)
    throw Error("\u6807\u9898\u91CD\u590D\u6216\u4EE3\u7801\u5757\u672A\u95ED\u5408\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const stop = targets.length ? lines.find((l) => l.heading && l.index > targets[0].index)?.index : void 0;
  const before = raw.slice(0, stop ?? raw.length);
  return before + (before && !before.endsWith("\n") ? nl : "") + (!body && !targets.length ? nl + headings[section] + nl : "") + (before ? nl : "") + input.replace(/^\n+|\n+$/g, "").replace(/\r?\n/g, nl) + (body ? nl : nl + nl) + raw.slice(stop ?? raw.length);
}
function completeTodo(raw, todo, toggle) {
  const current = summarize(raw).todos.find((t) => t.offset === todo.offset);
  if (!current || current.text !== todo.text || current.inProgress !== todo.inProgress)
    throw Error("\u5F85\u529E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
  if (!toggle)
    return raw.slice(0, todo.offset) + "x" + raw.slice(todo.offset + 1);
  const start = raw.lastIndexOf("\n", todo.offset) + 1;
  const newline2 = raw.indexOf("\n", todo.offset);
  const end = newline2 < 0 ? raw.length : newline2 - Number(raw[newline2 - 1] === "\r");
  const updated = toggle(raw.slice(start, end));
  if (!updated)
    return raw.slice(0, start) + raw.slice(newline2 < 0 ? end : newline2 + 1);
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  return raw.slice(0, start) + updated.replace(/\r?\n/g, eol) + raw.slice(end);
}
function summarize(raw, names = defaults) {
  const parts = Array(names.length + 1).fill("");
  let count = 0;
  const todos = [];
  let comment = "";
  for (const { text, heading, section, index, end } of scan(raw, names).lines) {
    if (!text || text === "---" || heading && (section >= 0 || text.includes("\u5386\u53F2\u4E0A\u7684\u4ECA\u5929")) || /^>\s*\[!warning\].*情绪稳定/.test(text) || /^今天是.*dateformat.*那年今日/.test(text))
      continue;
    if (comment) {
      if (text.includes(comment)) comment = "";
    } else if (text.startsWith("%%") && !text.includes("%%", 2)) comment = "%%";
    else if (text.startsWith("<!--") && !text.includes("-->")) comment = "-->";
    else {
      const task = text.match(/^(?:[-*+]|\d+[.)])[ \t]+\[([ /])\][ \t]+(.+)$/);
      if (task)
        todos.push({
          offset: index + raw.slice(index, end).indexOf("[") + 1,
          text: task[2],
          ...task[1] === "/" ? { inProgress: true } : {}
        });
    }
    const s = text.replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2").replace(/^#+\s*/, "");
    const i = section < 0 ? names.length : section;
    if (parts[i].length < 240)
      parts[i] = (parts[i] + " " + s).trim().slice(0, 240);
    count += s.replace(/\s/g, "").length;
  }
  return { parts, count, todos, cover: coverOf(raw) };
}
function editable(raw, i, names = defaults) {
  const { lines, unsafe } = scan(raw, names);
  if (unsafe) throw Error("\u6A21\u677F\u6216\u4EE3\u7801\u5757\u672A\u95ED\u5408\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  const headers = lines.filter((l) => l.heading);
  const hits = headers.filter((l) => l.section === i);
  if (i < names.length && hits.length > 1)
    throw Error("\u5B58\u5728\u91CD\u590D\u680F\u76EE\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  if (i < names.length && !hits.length) return null;
  let start = i === names.length ? metadataEnd(raw) : hits[0].end;
  const limit = i === names.length ? raw.length : headers.find((h) => h.index >= start)?.index ?? raw.length;
  const part = raw.slice(start, limit);
  const leading = part.match(
    /^(?:[ \t]*\r?\n)*(?:>\s*\[!warning\][^\n]*情绪稳定[^\n]*\n)?(?:[ \t]*\r?\n)*/
  )?.[0] || "";
  start += leading.length;
  const value = raw.slice(start, limit).replace(/(?:\r?\n)+$/, "");
  return {
    start,
    end: start + value.length,
    value: value.replace(/\r\n/g, "\n")
  };
}
function replacePart(raw, i, text, names = defaults) {
  const slot = editable(raw, i, names);
  if (!slot) return append(raw, i, text, names);
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const before = raw.slice(0, slot.start), after = raw.slice(slot.end);
  return before + (before && !before.endsWith("\n") ? nl : "") + text.replace(/\r?\n/g, nl) + (after && !after.startsWith(nl) ? nl + nl : "") + after;
}
function metadataEnd(raw) {
  return metadata(raw)?.length ?? 0;
}
function readable(raw) {
  return readableBody(raw.slice(metadataEnd(raw)));
}
var hiddenBody = [
  /^---[ \t]*\r?\n/,
  /^[ \t]*(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\s*\1[ \t]*\r?$/gim,
  /^([ \t]*(?:>[ \t]*)+)(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\1\2[ \t]*\r?$/gim,
  /^今天是.*dateformat.*那年今日.*$/gm,
  /^##\s*(?:📸\s*)?历史上的今天\s*$/gm,
  /^>\s*\[!warning\].*情绪稳定.*$/gm
];
function readableBody(raw, passes) {
  for (const pattern of hiddenBody) {
    if (!passes) {
      raw = raw.replace(pattern, "");
      continue;
    }
    const cuts = [];
    let removed = 0;
    raw = raw.replace(pattern, (text, ...args) => {
      const at = Number(args[args.length - 2]) - removed;
      removed += text.length;
      cuts.push({ at, removed });
      return "";
    });
    if (cuts.length) passes.push(cuts);
  }
  const leading = raw.length - raw.trimStart().length;
  if (leading) passes?.push([{ at: 0, removed: leading }]);
  return raw.trim();
}
function sourceOffset(passes, offset) {
  for (let i = passes.length - 1; i >= 0; i--) {
    const cuts = passes[i];
    let lo = 0, hi = cuts.length;
    while (lo < hi) {
      const mid = lo + hi >>> 1;
      if (cuts[mid].at <= offset) lo = mid + 1;
      else hi = mid;
    }
    if (lo) offset += cuts[lo - 1].removed;
  }
  return offset;
}
function previewSections(raw, names = defaults) {
  const heads = scan(raw, names).lines.filter((l) => l.heading);
  const parts = Array(names.length + 1).fill("");
  let offset = 0, i = names.length;
  for (const h of heads) {
    parts[i] += raw.slice(offset, h.index);
    i = h.section < 0 ? names.length : h.section;
    offset = i === names.length ? h.index : h.end;
  }
  parts[i] += raw.slice(offset);
  return parts.map(readable);
}
function journalMatcher(names, aliases, keyword, section) {
  const titles = new Map(names.map((name) => [label(name), label(name)]));
  for (const [name, alias] of aliases)
    if (titles.has(name)) titles.set(label(alias), name);
  const query = keyword.trim().replace(/\s+/g, " ");
  const pattern = query && new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "iu");
  return (raw, date) => {
    const matchDate = /^\d{4}(?:-\d\d){0,2}$/.test(query) && date.startsWith(query);
    const headings = scan(raw).lines.filter((line) => line.heading);
    const matches2 = [];
    const lines = [0];
    for (const m of raw.matchAll(/\n/g)) lines.push(m.index + 1);
    function point(offset) {
      let lo = 0, hi = lines.length;
      while (hi - lo > 1) {
        const mid = lo + hi >>> 1;
        if (lines[mid] <= offset) lo = mid;
        else hi = mid;
      }
      return { line: lo + 1, column: offset - lines[lo] + 1 };
    }
    let headingText = "";
    let start = metadataEnd(raw);
    let title = "";
    let current;
    function collect(end) {
      if (section && current !== section) return;
      const passes = [];
      const body = readableBody(raw.slice(start, end), passes);
      const source = (at) => start + sourceOffset(passes, at);
      function target(at, markdown, first = 0) {
        return {
          heading: headingText,
          start: point(source(at)),
          first: point(source(at + first)),
          original: raw.slice(source(at), source(at + markdown.length - 1) + 1),
          unique: true
        };
      }
      if (!body) return;
      const name = current || title || "\u6B63\u6587";
      if (!pattern || matchDate) {
        matches2.push({
          section: name,
          markdown: body,
          target: target(0, body)
        });
        return;
      }
      const breaks = scan(body).lines.filter((line) => !line.text);
      let offset = 0;
      for (const stop of [...breaks.map((line) => line.end), body.length]) {
        const part = body.slice(offset, stop);
        const markdown = part.trim();
        const at = offset + part.length - part.trimStart().length;
        offset = stop;
        const text = markdown.replace(/\s+/g, " ");
        const hit = pattern.exec(text);
        if (!hit) continue;
        const left = Math.max(0, hit.index - 36);
        const right = hit.index + hit[0].length;
        const end2 = Math.min(text.length, right + 64);
        let first = hit.index;
        for (const gap of markdown.matchAll(/\s+/g)) {
          if (gap.index >= first) break;
          first += gap[0].length - 1;
        }
        matches2.push({
          target: target(at, markdown, first),
          section: name,
          markdown,
          excerpt: {
            before: (left ? "\u2026" : "") + text.slice(left, hit.index),
            match: hit[0],
            after: text.slice(right, end2) + (end2 < text.length ? "\u2026" : "")
          }
        });
      }
    }
    for (const heading of headings) {
      collect(heading.index);
      headingText = heading.text;
      title = label(heading.text.replace(/^#{1,2}\s+/, ""));
      current = /^##\s/.test(heading.text) ? titles.get(title) : void 0;
      start = heading.end;
    }
    collect(raw.length);
    if (matchDate && !section && !matches2.length)
      matches2.push({ section: "\u6B63\u6587", markdown: "" });
    const seen = /* @__PURE__ */ new Map();
    for (const { target } of matches2) {
      if (!target) continue;
      const key = JSON.stringify([target.heading, target.original]);
      const previous = seen.get(key);
      if (previous) previous.unique = target.unique = false;
      seen.set(key, target);
    }
    return matches2;
  };
}
function locateMatch(old, candidates, unchanged) {
  const before = old.target;
  if (!before) return candidates.find((hit) => !hit.target);
  return candidates.find(
    ({ target, section }) => target && old.section === section && target.heading === before.heading && target.original === before.original && (unchanged ? target.start.line === before.start.line && target.start.column === before.start.column : before.unique && target.unique)
  );
}
function rowAt(offsets, pixel) {
  let lo = 0, hi = offsets.length - 1;
  while (lo + 1 < hi) {
    const m = lo + hi >>> 1;
    if (offsets[m] <= pixel) lo = m;
    else hi = m;
  }
  return lo;
}
function monthExcerpt(raw, names = defaults, markdown = false) {
  const found = /* @__PURE__ */ new Map();
  let attachment = false;
  let code = false;
  const source = readable(raw);
  for (const { text, section } of scan(source, names).lines) {
    if (!text || /^#{1,6}(?:\s|$)|^(?:-{3,}|_{3,}|\*{3,})$/.test(text))
      continue;
    const content = text.replace(/!\[\[[^\]]+\]\]|!\[[^\]]*\]\([^)]+\)/g, () => {
      attachment = true;
      return "";
    }).trim();
    const value = content.replace(/^(?:>\s*)+/, "").replace(/^\[![^\]]+\][+-]?\s*/, "").replace(/^(?:[-+*]|\d+[.)])(?:\s+\[[ xX-]\])?(?:\s+|$)/, "").trim();
    if (!value || /^#{1,6}(?:\s|$)|^(?:[-+*]|\|?[-:| ]+\|?|%%|\^\w+)$/.test(value))
      continue;
    const lines = found.get(section) || [];
    if (lines.length < 3) lines.push(markdown ? content : value);
    found.set(section, lines);
  }
  if (!found.size) {
    if (attachment) return ["\u542B\u9644\u4EF6"];
    code = /^(?:`{3,}|~{3,})/m.test(source);
    return [code ? "\u542B\u4EE3\u7801\u7247\u6BB5" : "\u6682\u65E0\u6B63\u6587"];
  }
  const groups = Array.from(found.values());
  const choices = groups.map((lines) => lines[0]);
  if (choices.length === 1) choices.push(...groups[0].slice(1));
  return choices.slice(0, 3);
}

// src/catalog.ts
var Catalog = class {
  constructor(app, source, notify, names) {
    this.app = app;
    this.source = source;
    this.notify = notify;
    this.names = names;
    this.rows = /* @__PURE__ */ new Map();
    this.paths = /* @__PURE__ */ new Map();
    this.closed = false;
    this.generation = /* @__PURE__ */ new Map();
    this.queue = [];
    this.running = false;
  }
  async start() {
    const files = this.app.vault.getMarkdownFiles();
    for (const f of files) {
      const d = this.source.key(f.path);
      if (d) this.paths.set(d, f.path);
    }
    this.notify();
    try {
      const stored = this.app.loadLocalStorage("daily-folio-cache");
      let id = typeof stored === "string" ? stored : "";
      if (!id) {
        id = crypto.randomUUID();
        this.app.saveLocalStorage("daily-folio-cache", id);
      }
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(
          "daily-folio-2-" + id + "-" + JSON.stringify([this.source.folder, this.source.format]),
          1
        );
        req.onupgradeneeded = () => req.result.createObjectStore("summaries");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? Error("\u65E0\u6CD5\u6253\u5F00\u65E5\u8BB0\u7F13\u5B58"));
      });
      if (this.closed) {
        db.close();
        return;
      }
      this.db = db;
    } catch {
    }
    this.queue = [...this.paths.keys()].sort();
    void this.pump();
  }
  async pump() {
    if (this.running || this.closed) return;
    this.running = true;
    while (this.queue.length && !this.closed) {
      const batch = this.queue.splice(-16);
      await Promise.all(batch.map((d) => this.read(d, false)));
      if (!this.closed) this.notify();
      await new Promise((r) => window.setTimeout(r, 12));
    }
    this.running = false;
  }
  focus(prefix) {
    if (!this.queue.length) return;
    const priority = this.queue.filter((d) => d.startsWith(prefix));
    if (priority.length)
      this.queue = this.queue.filter((d) => !d.startsWith(prefix)).concat(priority);
  }
  store() {
    return this.db?.transaction("summaries", "readwrite").objectStore("summaries");
  }
  async read(d, fresh) {
    const path = this.paths.get(d);
    if (!path || this.closed) return;
    const f = this.app.vault.getAbstractFileByPath(path);
    if (!(f instanceof import_obsidian.TFile)) return;
    const stamp2 = "4:" + JSON.stringify(this.names) + ":" + f.stat.mtime + ":" + f.stat.size + ":" + f.stat.ctime;
    const rev = this.generation.get(d);
    const current = () => !this.closed && rev === this.generation.get(d);
    try {
      let row;
      if (!fresh && this.db)
        row = await new Promise((resolve) => {
          const req = this.db.transaction("summaries").objectStore("summaries").get(d);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(void 0);
        });
      if (!current()) return;
      if (!row || row.stamp !== stamp2) {
        const raw = await this.app.vault.cachedRead(f);
        if (!current()) return;
        row = { ...summarize(raw, this.names), stamp: stamp2 };
        this.rows.set(d, row);
        this.store()?.put(row, d);
      } else this.rows.set(d, row);
    } catch {
    }
  }
  revision(date) {
    return this.generation.get(date) ?? 0;
  }
  change(path, removed = false) {
    const d = this.source.key(path);
    if (!d || this.closed) return;
    this.generation.set(d, (this.generation.get(d) || 0) + 1);
    if (removed) {
      this.paths.delete(d);
      this.rows.delete(d);
      this.store()?.delete(d);
      this.notify();
      return;
    }
    this.paths.set(d, path);
    void this.read(d, true).then(() => {
      if (!this.closed) this.notify();
    });
  }
  close() {
    this.closed = true;
    this.db?.close();
  }
};

// src/view.ts
var import_obsidian7 = require("obsidian");

// src/images.ts
var import_obsidian2 = require("obsidian");
var formats = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif"
};
function filePicker(host, select) {
  const picker = host.createEl("input", { type: "file" });
  picker.hidden = true;
  picker.accept = Object.keys(formats).join(",");
  picker.onchange = () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) select(file);
  };
  return () => picker.click();
}
function pasteImages(host, select) {
  host.onpaste = (event) => {
    const file = Array.from(event.clipboardData?.files || []).find(
      (f) => f.type.startsWith("image/")
    );
    if (!file) return;
    event.preventDefault();
    event.stopPropagation();
    select(file);
  };
}
async function saveImage(app, source, date, image, folder) {
  const ext = formats[image.type];
  if (!ext || !image.size)
    throw Error("\u8BF7\u9009\u62E9 PNG\u3001JPEG\u3001GIF\u3001WebP \u6216 AVIF \u56FE\u7247");
  const stem = date + "-" + Date.now();
  const name = stem + "." + ext;
  let path = folder ? "" : await app.fileManager.getAvailablePathForAttachment(name, source);
  if (folder || !path.includes("/")) {
    const dir = (folder || "file").trim().replace(/\/+$/, "");
    const parts = dir.split("/");
    if (!imagePath(dir + "/" + name) || parts.some(
      (part) => part.startsWith(".") || part.endsWith(".") || part.trim() !== part || /[<>?*]/.test(part)
    ))
      throw Error("\u8BF7\u5728\u62FE\u65E5\u8BBE\u7F6E\u4E2D\u586B\u5199\u6709\u6548\u7684\u5E93\u5185\u56FE\u7247\u76EE\u5F55");
    let parent = "";
    for (const part of parts) {
      parent = parent ? parent + "/" + part : part;
      const existing = app.vault.getAbstractFileByPath(parent);
      if (existing instanceof import_obsidian2.TFolder) continue;
      if (existing) throw Error("\u56FE\u7247\u76EE\u5F55\u4E0E\u5DF2\u6709\u6587\u4EF6\u91CD\u540D");
      try {
        await app.vault.createFolder(parent);
      } catch (error) {
        if (!(app.vault.getAbstractFileByPath(parent) instanceof import_obsidian2.TFolder))
          throw error;
      }
    }
    path = dir + "/" + name;
    for (let n = 1; app.vault.getAbstractFileByPath(path); n++)
      path = dir + "/" + stem + "-" + n + "." + ext;
  }
  if (!imagePath(path)) throw Error("\u9644\u4EF6\u76EE\u5F55\u5305\u542B\u65E0\u6CD5\u7528\u4E8E\u56FE\u7247\u94FE\u63A5\u7684\u5B57\u7B26");
  return app.vault.createBinary(path, await image.arrayBuffer());
}
async function clipboardImage(doc) {
  const clipboard = doc.defaultView?.navigator.clipboard;
  if (!clipboard?.read) throw Error("\u8BF7\u5728\u7A97\u53E3\u4E2D\u6309 \u2318 / Ctrl + V \u7C98\u8D34\u56FE\u7247");
  const items = await clipboard.read();
  for (const item of items) {
    const type = item.types.find(
      (t) => Object.prototype.hasOwnProperty.call(formats, t)
    );
    if (type) return item.getType(type);
  }
  throw Error("\u526A\u8D34\u677F\u91CC\u6CA1\u6709\u652F\u6301\u7684\u56FE\u7247");
}
async function png(app, file) {
  const bytes = await app.vault.readBinary(file);
  if (/\.png$/i.test(file.path))
    return new Blob([bytes], { type: "image/png" });
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const canvas = createEl("canvas");
  try {
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw Error("\u65E0\u6CD5\u8F6C\u6362\u56FE\u7247");
    context.drawImage(bitmap, 0, 0);
    return await new Promise(
      (resolve, reject) => canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(Error("\u65E0\u6CD5\u590D\u5236\u56FE\u7247")),
        "image/png"
      )
    );
  } finally {
    bitmap.close();
  }
}
async function copyImage(app, doc, file) {
  const win = doc.defaultView;
  if (!win?.navigator.clipboard?.write || !win.ClipboardItem)
    throw Error("\u5F53\u524D\u8BBE\u5907\u4E0D\u652F\u6301\u590D\u5236\u56FE\u7247");
  await win.navigator.clipboard.write([
    new win.ClipboardItem({ "image/png": png(app, file) })
  ]);
}

// src/weather.ts
var weatherSlot = () => Math.floor(Date.now() / 18e5);
function weatherSummary(city, now) {
  return [city.name, now.label, now.temperature + "\xB0C"].filter(Boolean).join(" ");
}
function savedWeather(raw) {
  const value = (metadata(raw) || "").match(/^weather:[ \t]*([^\r\n]*)/m)?.[1].trim();
  if (!value || /^(?:#|[|>]|null$|~$)/i.test(value)) return "";
  return value.replace(/^(['"])(.*)\1$/, "$2").trim();
}
function conditions(code, night) {
  if (code === 0) return { label: "\u6674", icon: night ? "moon" : "sun" };
  if (code === 1 || code === 2)
    return {
      label: code === 1 ? "\u6674\u95F4\u591A\u4E91" : "\u591A\u4E91",
      icon: night ? "cloud-moon" : "cloud-sun"
    };
  if (code === 3) return { label: "\u9634", icon: "cloud" };
  if ([45, 48].includes(code)) return { label: "\u96FE", icon: "cloud-fog" };
  if ([51, 53, 55].includes(code))
    return { label: "\u6BDB\u6BDB\u96E8", icon: "cloud-drizzle" };
  if ([56, 57, 66, 67].includes(code))
    return { label: "\u51BB\u96E8", icon: "cloud-hail" };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { label: "\u96EA", icon: "cloud-snow" };
  if ([95, 96, 99].includes(code))
    return { label: "\u96F7\u66B4", icon: "cloud-lightning" };
  if ([61, 63, 65, 80, 81, 82].includes(code))
    return {
      label: code >= 80 ? "\u9635\u96E8" : code === 61 ? "\u5C0F\u96E8" : code === 63 ? "\u4E2D\u96E8" : "\u5927\u96E8",
      icon: "cloud-rain"
    };
  return { label: "", icon: "thermometer" };
}
async function cities(query, get) {
  const data = await get(
    "https://geocoding-api.open-meteo.com/v1/search?language=zh&count=6&name=" + encodeURIComponent(query.trim())
  );
  return (data.results ?? []).filter(
    (c) => c.name && Number.isFinite(c.latitude) && Number.isFinite(c.longitude)
  ).map((c) => ({
    name: c.name,
    region: [c.admin1, c.country].filter(Boolean).join(" \xB7 "),
    latitude: c.latitude,
    longitude: c.longitude
  }));
}
var Weather = class {
  constructor(get) {
    this.get = get;
  }
  current(city) {
    const key = city.latitude + "," + city.longitude;
    if (this.cache?.key === key && Date.now() < this.cache.until)
      return this.cache.value;
    const value = this.load(city);
    const entry = this.cache = {
      key,
      until: (weatherSlot() + 1) * 18e5,
      value
    };
    void value.catch(() => {
      entry.until = Date.now() + 6e4;
    });
    return value;
  }
  clear() {
    this.cache = void 0;
  }
  async load(city) {
    const data = await this.get(
      "https://api.open-meteo.com/v1/forecast?latitude=" + city.latitude + "&longitude=" + city.longitude + "&current=temperature_2m,weather_code,is_day"
    );
    const now = data.current;
    if (!now || !Number.isFinite(now.temperature_2m) || !Number.isFinite(now.weather_code))
      throw Error("\u6682\u65E0\u5929\u6C14\u6570\u636E");
    return {
      ...conditions(now.weather_code, !now.is_day),
      temperature: Math.round(now.temperature_2m)
    };
  }
};

// src/weather-ui.ts
var import_obsidian3 = require("obsidian");
async function weatherRequest(url) {
  let timeout;
  try {
    const response = await Promise.race([
      (0, import_obsidian3.requestUrl)({ url }),
      new Promise((_, reject) => {
        timeout = window.setTimeout(() => reject(Error("\u5929\u6C14\u8BF7\u6C42\u8D85\u65F6")), 1e4);
      })
    ]);
    return JSON.parse(response.text);
  } finally {
    window.clearTimeout(timeout);
  }
}
function weatherSettings(p, changed) {
  const m = new import_obsidian3.Modal(p.app);
  m.setTitle("\u5929\u6C14");
  const el = m.contentEl;
  el.addClass("df-weather-settings");
  const city = p.opts.city;
  const choose = (next) => {
    p.opts.city = next;
    p.weather.clear();
    p.save();
    changed?.();
    m.close();
  };
  if (city) {
    const current = el.createDiv();
    const info = current.createEl("strong", {
      text: city.name + " \xB7 \u6B63\u5728\u83B7\u53D6\u5929\u6C14\u2026"
    });
    void p.weather.current(city).then(async (now) => {
      if (!info.isConnected) return;
      const summary = weatherSummary(city, now);
      info.setText(summary);
      const date = day(), file = p.app.vault.getAbstractFileByPath(p.path(date));
      if (!(file instanceof import_obsidian3.TFile)) return;
      const saved = savedWeather(await p.app.vault.cachedRead(file));
      if (saved) {
        current.createEl("small", { text: "\u4ECA\u65E5\u65E5\u8BB0\u5DF2\u8BB0\u5F55 \xB7 " + saved });
        return;
      }
      const save = current.createEl("button", { text: "\u8BB0\u5F55\u5230\u4ECA\u65E5\u65E5\u8BB0" });
      save.onclick = () => {
        save.disabled = true;
        if (day() !== date || p.path(date) !== file.path) {
          new import_obsidian3.Notice("\u65E5\u671F\u6216\u65E5\u8BB0\u6765\u6E90\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00");
          return;
        }
        if (p.sync.state.conflicts.has(file.path)) {
          new import_obsidian3.Notice("\u8BF7\u5148\u89E3\u51B3\u4ECA\u65E5\u65E5\u8BB0\u7684\u540C\u6B65\u51B2\u7A81");
          save.disabled = false;
          return;
        }
        void p.app.fileManager.processFrontMatter(file, (data) => {
          if (data.weather != null && data.weather !== "")
            throw Error("\u5DF2\u6709\u5929\u6C14");
          data.weather = summary;
        }).then(() => {
          new import_obsidian3.Notice("\u5DF2\u8BB0\u5F55\u5929\u6C14");
          m.close();
        }).catch(() => {
          new import_obsidian3.Notice("\u672A\u5199\u5165\uFF0C\u8BF7\u68C0\u67E5\u65E5\u8BB0\u5C5E\u6027");
          save.disabled = false;
        });
      };
    }).catch(() => info.setText(city.name + " \xB7 \u5929\u6C14\u6682\u4E0D\u53EF\u7528"));
  }
  el.createEl("small", {
    text: "\u624B\u52A8\u9009\u57CE\u5E02\uFF0C\u4E0D\u8BFB\u53D6\u8BBE\u5907\u4F4D\u7F6E\u3002\u641C\u7D22\u4F1A\u53D1\u9001\u57CE\u5E02\u540D\uFF0C\u663E\u793A\u5B9E\u65F6\u5929\u6C14\u4F1A\u53D1\u9001\u57CE\u5E02\u5750\u6807\u3002\u53EF\u5728\u62FE\u65E5\u8BBE\u7F6E\u4E2D\u5173\u95ED\u81EA\u52A8\u8BB0\u5F55\u3002\u8BB0\u5F55\u540E\uFF0C\u57CE\u5E02\u548C\u5929\u6C14\u4F1A\u968F\u65E5\u8BB0\u540C\u6B65\u3002"
  });
  const row = el.createDiv({ cls: "df-weather-search" });
  const input = row.createEl("input", {
    type: "search",
    placeholder: "\u8F93\u5165\u57CE\u5E02\u540D",
    attr: { "aria-label": "\u57CE\u5E02\u540D" }
  });
  const search = row.createEl("button", { text: "\u641C\u7D22\u57CE\u5E02", cls: "mod-cta" });
  const results = el.createDiv();
  const find = async () => {
    if (search.disabled || !input.value.trim()) return;
    search.disabled = true;
    results.setText("\u641C\u7D22\u4E2D\u2026");
    try {
      const matches2 = await cities(input.value, weatherRequest);
      results.empty();
      if (!matches2.length) results.setText("\u672A\u627E\u5230\u57CE\u5E02\uFF0C\u8BF7\u5C1D\u8BD5\u5B8C\u6574\u540D\u79F0\u6216\u62FC\u97F3");
      for (const c of matches2)
        results.createEl("button", {
          text: [c.name, c.region].filter(Boolean).join(" \xB7 ")
        }).onclick = () => choose(c);
    } catch {
      results.setText("\u65E0\u6CD5\u641C\u7D22\u57CE\u5E02\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5");
    } finally {
      search.disabled = false;
    }
  };
  search.onclick = () => void find();
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      void find();
    }
  };
  if (city)
    el.createEl("button", { text: "\u5173\u95ED\u5B9E\u65F6\u5929\u6C14" }).onclick = () => choose(null);
  el.createEl("a", {
    text: "\u5929\u6C14\u6570\u636E\u6765\u81EA Open-Meteo \u2197",
    href: "https://open-meteo.com/",
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
  m.open();
  input.focus();
  return m;
}

// src/deadlines.ts
function deadline(text, today) {
  const match = /(?:📅\uFE0F?\s*(\d{4}-\d\d-\d\d)(?!\d)|\[\s*due\s*::\s*(\d{4}-\d\d-\d\d)\s*\]|\(\s*due\s*::\s*(\d{4}-\d\d-\d\d)\s*\))/i.exec(
    text
  );
  const due = match && (match[1] || match[2] || match[3]);
  if (!due || !valid(due)) return { title: text, due: "", late: 0 };
  return {
    title: text.replace(match[0], "").trim() || "\u5F85\u529E",
    due,
    late: Math.max(0, (Date.parse(today) - Date.parse(due)) / 864e5)
  };
}
function pendingTasks(dates, rows, today, firstDay) {
  const list = [];
  for (const d of dates) {
    if (d > today) continue;
    if (d < firstDay) break;
    for (const task of rows.get(d)?.todos || [])
      list.push({ d, task, ...deadline(task.text, today) });
  }
  return list.sort((a, b) => b.late - a.late);
}

// src/journal-search.ts
var import_obsidian4 = require("obsidian");
function follow(old, found) {
  const same = found.filter(
    (hit) => hit.file === old.file && hit.path === old.path && hit.date === old.date
  );
  return locateMatch(old, same, same[0]?.raw === old.raw);
}
function countLabel(found) {
  const count = new Set(found.map(({ date }) => date)).size;
  return count ? `${count} \u5929 \xB7 ${found.length} \u6761\u7ED3\u679C` : "\u6682\u65E0\u5339\u914D\u8BB0\u5F55";
}
function normalizeSearchText(raw) {
  return raw.replace(/\r\n/g, "\n");
}
function trackReveal(view, mode, before, raw) {
  const revealed = mode.getFoldInfo?.();
  if (!revealed || !mode.applyFoldInfo || revealed.folds.length >= before.folds.length)
    return;
  const file = view.file;
  const unload = view.onUnloadFile.bind(view);
  const own = Object.getOwnPropertyDescriptor(view, "onUnloadFile");
  let active = true;
  const restore = () => {
    if (!active) return;
    active = false;
    try {
      if (view.onUnloadFile === close) {
        if (own) Object.defineProperty(view, "onUnloadFile", own);
        else Reflect.deleteProperty(view, "onUnloadFile");
      }
      if (view.file !== file || view.currentMode !== mode || JSON.stringify(mode.getFoldInfo?.()) !== JSON.stringify(revealed) || normalizeSearchText(view.editor.getValue()) !== raw)
        return;
      mode.applyFoldInfo?.(before);
      mode.requestSaveFolds?.cancel?.();
    } catch (error) {
      console.warn("Could not restore search folds", error);
    }
  };
  const close = (file2) => {
    restore();
    return unload(file2);
  };
  view.onUnloadFile = close;
  return restore;
}
var pageSize = 12;
var JournalSearch = class extends import_obsidian4.Modal {
  constructor(plugin, selected, home) {
    super(plugin.app);
    this.plugin = plugin;
    this.selected = selected;
    this.home = home;
    this.run = 0;
    this.opening = false;
    this.snapshots = /* @__PURE__ */ new Map();
  }
  focusKeyword() {
    this.query?.focus();
  }
  dispose() {
    this.clearReturn?.();
    this.resume = void 0;
    this.close();
  }
  current(hit) {
    return hit.file.path === hit.path && this.plugin.catalog.paths.get(hit.date) === hit.path && this.app.vault.getAbstractFileByPath(hit.path) === hit.file;
  }
  sources(file) {
    return this.app.workspace.getLeavesOfType("markdown").flatMap((leaf) => {
      const { view } = leaf;
      return view instanceof import_obsidian4.MarkdownView && view.file === file && view.getMode() === "source" ? [{ leaf, raw: normalizeSearchText(view.editor.getValue()) }] : [];
    });
  }
  buffers(file) {
    return new Set(this.sources(file).map((source) => source.raw));
  }
  async visit(hit, state, match, run) {
    const { workspace, vault } = this.app;
    const missing2 = "\u65E0\u6CD5\u786E\u8BA4\u539F\u6587\uFF0C\u8BF7\u91CD\u65B0\u641C\u7D22";
    if (!this.current(hit)) throw new Error(missing2);
    const disk = normalizeSearchText(await vault.read(hit.file));
    if (run !== this.run) return;
    if (!this.current(hit)) throw new Error(missing2);
    const editors = this.sources(hit.file);
    const sources = new Set(editors.map((source) => source.raw));
    if (disk !== hit.raw || sources.size > 1) state.snapshots.delete(hit.date);
    const [draft] = sources;
    const reuse = state.locate && editors.length === 1 && draft !== void 0 && draft !== disk && (draft === hit.raw || !!locateMatch(hit, match(draft, hit.date), false));
    const leaf = reuse ? editors[0].leaf : workspace.getLeaf("tab");
    if (reuse) {
      await workspace.revealLeaf(leaf);
      if (run !== this.run) return;
      workspace.setActiveLeaf(leaf, { focus: true });
    } else
      await leaf.openFile(hit.file, {
        active: true,
        state: { mode: "source" }
      });
    if (run !== this.run) return;
    const view = leaf.view;
    if (!this.current(hit) || !(view instanceof import_obsidian4.MarkdownView) || view.file !== hit.file || view.getMode() !== "source")
      throw new Error(missing2);
    const editor = view.editor;
    const raw = normalizeSearchText(editor.getValue());
    const confirmed = state.locate && sources.size <= 1 && (sources.size ? sources.has(raw) : disk === raw) && this.buffers(hit.file).size <= 1;
    let target = confirmed ? hit.target : void 0;
    if (target && raw !== hit.raw)
      target = locateMatch(hit, match(raw, hit.date), false)?.target;
    this.shouldRestoreSelection = false;
    this.resume = state;
    this.close();
    const back = view.containerEl.createEl("button", {
      cls: "df-search-return",
      text: "\u8FD4\u56DE\u641C\u7D22\u7ED3\u679C"
    });
    view.contentEl.before(back);
    const watch = workspace.on("layout-change", () => {
      if (leaf.view !== view || view.file !== hit.file || !workspace.getLeavesOfType("markdown").includes(leaf)) {
        this.clearReturn?.();
        this.resume = void 0;
      }
    });
    let restoreFolds;
    this.clearReturn = () => {
      restoreFolds?.();
      workspace.offref(watch);
      back.remove();
      view.containerEl.removeClass("df-search-flash");
      this.clearReturn = void 0;
    };
    back.onclick = () => {
      this.clearReturn?.();
      workspace.setActiveLeaf(this.home, { focus: true });
      this.shouldRestoreSelection = true;
      this.open();
    };
    if (target) {
      const pos = { line: target.first.line - 1, ch: target.first.column - 1 };
      const mode = view.currentMode;
      const folds = mode?.getFoldInfo?.();
      if (reuse) mode?.requestSaveFolds?.run?.();
      else mode?.requestSaveFolds?.cancel?.();
      editor.focus();
      if (hit.excerpt) {
        const line = editor.getLine(pos.line);
        const next = pos.ch + ((line.codePointAt(pos.ch) ?? 0) > 65535 ? 2 : 1);
        if (pos.ch > 0 && "*_~=`[".includes(line[pos.ch - 1]) && next < line.length)
          editor.setCursor({ line: pos.line, ch: next });
      }
      editor.setCursor(pos);
      editor.scrollIntoView({ from: pos, to: pos }, true);
      if (folds) restoreFolds = trackReveal(view, mode, folds, raw);
      if (hit.excerpt) {
        view.containerEl.addClass("df-search-flash");
        window.setTimeout(
          () => view.containerEl.removeClass("df-search-flash"),
          1600
        );
      }
    } else {
      if (state.locate) new import_obsidian4.Notice("\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u65E0\u6CD5\u5B9A\u4F4D\uFF0C\u5DF2\u6253\u5F00\u5F53\u5929\u539F\u6587");
      editor.focus();
    }
  }
  onClose() {
    this.run++;
    this.snapshots = /* @__PURE__ */ new Map();
    this.stopTracking?.();
    this.owner?.unload();
    this.owner = void 0;
    this.query = void 0;
    this.contentEl.empty();
  }
  onOpen() {
    this.setTitle("\u641C\u7D22\u65E5\u8BB0");
    const panel = this.contentEl;
    panel.addClass("df");
    panel.addClass("df-journal-search");
    panel.dataset.theme = this.plugin.opts.theme;
    const form = panel.createEl("form");
    const query = this.query = form.createEl("input", {
      type: "search",
      cls: "df-search",
      attr: {
        "aria-label": "\u5173\u952E\u8BCD\u6216\u65E5\u671F",
        placeholder: "\u5173\u952E\u8BCD\u6216 YYYY-MM-DD"
      }
    });
    const filters = form.createDiv({ cls: "df-search-filters" });
    const column = filters.createEl("label", { text: "\u680F\u76EE" }).createEl("select");
    column.createEl("option", { text: "\u5168\u90E8\u680F\u76EE" }).value = "";
    for (const name of this.plugin.opts.sections.map(label))
      column.createEl("option", { text: name, value: name });
    const from = filters.createEl("label", { text: "\u5F00\u59CB\u65E5\u671F" }).createEl("input", { type: "date" });
    const to = filters.createEl("label", { text: "\u7ED3\u675F\u65E5\u671F" }).createEl("input", { type: "date" });
    const actions = form.createDiv({ cls: "df-search-actions" });
    const month = actions.createEl("button", {
      type: "button",
      text: "\u6240\u9009\u6708\u4EFD"
    });
    month.title = this.selected.slice(0, 7);
    month.onclick = () => {
      const date = dateOf(this.selected);
      from.value = this.selected.slice(0, 7) + "-01";
      to.value = day(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12));
    };
    actions.createEl("button", {
      type: "submit",
      text: "\u641C\u7D22",
      cls: "mod-cta"
    });
    const status = panel.createEl("p", {
      cls: "df-search-status",
      attr: { role: "status" }
    });
    const results = panel.createDiv({ cls: "df-search-results" });
    const pages = panel.createDiv({ cls: "df-search-actions" });
    const resetPage = () => {
      this.stopTracking?.();
      this.owner?.unload();
      this.owner = void 0;
      results.empty();
      pages.empty();
    };
    const readFilters = () => ({
      keyword: query.value,
      section: column.value,
      start: from.value,
      end: to.value
    });
    const launch = (submitted, resume2) => {
      const run = this.run;
      this.snapshots.clear();
      status.textContent = "\u6B63\u5728\u641C\u7D22\u65E5\u8BB0\u2026";
      void search(run, submitted, resume2).catch(() => {
        if (run === this.run) status.textContent = "\u641C\u7D22\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002";
      });
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      this.run++;
      resetPage();
      const start = from.value, end = to.value;
      if (start && !valid(start) || end && !valid(end) || start && end && start > end) {
        status.textContent = "\u8BF7\u9009\u62E9\u6709\u6548\u65E5\u671F\uFF0C\u7ED3\u675F\u65E5\u671F\u4E0D\u80FD\u65E9\u4E8E\u5F00\u59CB\u65E5\u671F\u3002";
        return;
      }
      const keyword = query.value.trim(), section = column.value;
      if (!keyword && !section && !start && !end) {
        status.textContent = "\u8F93\u5165\u5173\u952E\u8BCD\uFF0C\u6216\u9009\u62E9\u680F\u76EE\u548C\u65E5\u671F\u8303\u56F4\u3002";
        return;
      }
      launch({ ...readFilters(), keyword });
    };
    const search = async (run, submitted, resume2) => {
      const { keyword, section, start, end } = submitted;
      const { catalog, opts } = this.plugin;
      const match = journalMatcher(
        opts.sections,
        opts.aliases,
        keyword,
        section
      );
      const dates = Array.from(catalog.paths.keys()).sort().reverse().filter((date) => (!start || date >= start) && (!end || date <= end));
      const found = [];
      const snapshots = /* @__PURE__ */ new Map();
      const rules = JSON.stringify([opts.sections, opts.aliases]);
      const stamp2 = (date, file) => [
        catalog.revision(date),
        file.stat.mtime,
        file.stat.ctime,
        file.stat.size,
        rules
      ].join(":");
      const current = (date) => {
        const prior = resume2?.snapshots.get(date);
        if (!prior || catalog.paths.get(date) !== prior.path || this.app.vault.getAbstractFileByPath(prior.path) !== prior.file || stamp2(date, prior.file) !== prior.stamp)
          return false;
        const buffers = this.buffers(prior.file);
        if (!buffers.size) return prior.buffer === void 0;
        return buffers.size === 1 && buffers.has(prior.buffer ?? prior.matchedText ?? "");
      };
      if (resume2 && resume2.snapshots.size === dates.length && dates.every(current)) {
        this.snapshots = resume2.snapshots;
        const { found: found2, index: index2 } = resume2;
        status.textContent = countLabel(found2);
        renderPage(
          found2,
          Math.floor(index2 / pageSize),
          submitted,
          match,
          run,
          resume2,
          index2,
          true
        );
        return;
      }
      let unavailable = 0;
      for (let i = 0; i < dates.length && run === this.run; i += 16) {
        const batch = await Promise.all(
          dates.slice(i, i + 16).map(async (date) => {
            const path = catalog.paths.get(date);
            if (!path) return [];
            const file = this.app.vault.getAbstractFileByPath(path);
            if (!(file instanceof import_obsidian4.TFile)) return [];
            try {
              const version = stamp2(date, file);
              const disk = resume2 ? await this.app.vault.read(file) : await this.app.vault.cachedRead(file);
              const buffers = this.buffers(file);
              const raw = buffers.size === 1 ? [...buffers][0] : normalizeSearchText(disk);
              if (run !== this.run || catalog.paths.get(date) !== path)
                return [];
              const hits = match(raw, date).map((hit) => ({
                ...hit,
                date,
                path,
                file,
                raw
              }));
              if (buffers.size <= 1)
                snapshots.set(date, {
                  file,
                  path,
                  stamp: version,
                  buffer: buffers.size ? raw : void 0,
                  matchedText: hits[0]?.raw
                });
              return hits;
            } catch {
              unavailable++;
              return [];
            }
          })
        );
        for (const hits of batch) for (const hit of hits) found.push(hit);
        if (i + 16 < dates.length)
          await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
      if (run !== this.run) return;
      this.snapshots = snapshots;
      status.textContent = countLabel(found) + (unavailable ? `\uFF08${unavailable} \u7BC7\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\uFF09` : "");
      if (!found.length) {
        if (resume2) query.focus();
        return;
      }
      const original = resume2 && follow(resume2.found[resume2.index], found);
      const index = original ? found.indexOf(original) : Math.min(resume2?.index ?? 0, found.length - 1);
      const page = Math.floor(index / pageSize);
      renderPage(found, page, submitted, match, run, resume2, index, !!original);
    };
    const renderPage = (found, page, submitted, match, run, resume2, index = 0, retained = false) => {
      resetPage();
      const owner = this.owner = new import_obsidian4.Component();
      owner.load();
      const expanded = new Set(
        resume2?.expanded.map((hit) => follow(hit, found))
      );
      const details = /* @__PURE__ */ new Map();
      let focus;
      const bind = (button3, hit, locate) => {
        if (resume2 && (found[index] === hit || !locate && !resume2.locate && found[index].date === hit.date) && (locate === resume2.locate || !hit.target || !retained))
          focus = button3;
        button3.onclick = () => {
          if (this.opening) return;
          this.opening = true;
          const state = {
            snapshots: this.snapshots,
            draft: readFilters(),
            submitted,
            found,
            index: found.indexOf(hit),
            locate,
            top: button3.getBoundingClientRect().top - this.viewport(results).getBoundingClientRect().top,
            expanded: [...details].filter(([, detail]) => detail.open).map(([item]) => item)
          };
          void this.visit(hit, state, match, run).catch(() => {
            if (run === this.run) new import_obsidian4.Notice("\u65E0\u6CD5\u786E\u8BA4\u539F\u6587\uFF0C\u8BF7\u91CD\u65B0\u641C\u7D22");
          }).finally(() => {
            this.opening = false;
          });
        };
      };
      let date = "";
      let article = results;
      for (const hit of found.slice(page * pageSize, (page + 1) * pageSize)) {
        if (hit.date !== date) {
          date = hit.date;
          article = results.createEl("article", { cls: "df-search-day" });
          const header = article.createDiv({ cls: "df-search-day-header" });
          header.createEl("h3", { text: date });
          bind(
            header.createEl("button", { type: "button", text: "\u6253\u5F00\u539F\u6587" }),
            hit,
            false
          );
        }
        const entry = article.createDiv({ cls: "df-search-hit" });
        if (hit.target)
          bind(
            entry.createEl("button", {
              type: "button",
              cls: "df-search-locate",
              text: hit.excerpt ? "\u5B9A\u4F4D\u6B64\u6BB5" : "\u5B9A\u4F4D\u6B64\u5757"
            }),
            hit,
            true
          );
        const preview = (host) => {
          const body = host.createDiv({
            cls: "df-search-body markdown-rendered"
          });
          if (!hit.markdown) body.textContent = "\u6682\u65E0\u6B63\u6587";
          else
            void import_obsidian4.MarkdownRenderer.render(
              this.app,
              hit.markdown,
              body,
              hit.path,
              owner
            ).catch(() => {
              body.textContent = hit.markdown;
            });
        };
        if (hit.excerpt) {
          const detail = entry.createEl("details");
          const summary = detail.createEl("summary");
          summary.createEl("strong", { text: hit.section });
          const snippet = summary.createSpan({ cls: "df-search-snippet" });
          snippet.createSpan({ text: hit.excerpt.before });
          snippet.createEl("mark", { text: hit.excerpt.match });
          snippet.createSpan({ text: hit.excerpt.after });
          details.set(hit, detail);
          if (expanded.has(hit)) {
            detail.open = true;
            preview(detail);
          }
          detail.ontoggle = () => {
            if (detail.open && !detail.querySelector(".df-search-body"))
              preview(detail);
          };
        } else {
          entry.createEl("strong", { text: hit.section });
          preview(entry);
        }
      }
      const total = Math.ceil(found.length / pageSize);
      if (total >= 2) {
        const move = (target) => {
          renderPage(found, target, submitted, match, run);
          results.tabIndex = -1;
          results.focus();
          results.scrollIntoView({ block: "start" });
        };
        const back = pages.createEl("button", {
          type: "button",
          text: "\u4E0A\u4E00\u9875"
        });
        back.disabled = page === 0;
        back.onclick = () => move(page - 1);
        pages.createSpan({ text: `${page + 1} / ${total}` });
        const next = pages.createEl("button", {
          type: "button",
          text: "\u4E0B\u4E00\u9875"
        });
        next.disabled = page + 1 === total;
        next.onclick = () => move(page + 1);
      }
      if (resume2) {
        const button3 = focus ?? results.querySelector("button");
        if (button3)
          this.restore(button3, results, retained ? resume2.top : void 0);
      }
    };
    const resume = this.resume;
    this.resume = void 0;
    if (resume) {
      query.value = resume.draft.keyword;
      column.value = resume.draft.section;
      from.value = resume.draft.start;
      to.value = resume.draft.end;
      this.run++;
      launch(resume.submitted, resume);
    }
  }
  viewport(results) {
    let node = results;
    while (node !== this.modalEl && node.parentElement) {
      if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(window.getComputedStyle(node).overflowY))
        return node;
      node = node.parentElement;
    }
    return this.modalEl;
  }
  restore(button3, results, top) {
    button3.focus({ preventScroll: true });
    button3.scrollIntoView({ block: "nearest" });
    const panel = this.contentEl;
    const adjust = () => {
      if (!button3.isConnected || !button3.matches(":focus") || top === void 0)
        return;
      const scroll = this.viewport(results);
      const rect = button3.getBoundingClientRect();
      const offset = rect.top - scroll.getBoundingClientRect().top;
      const desired = Math.max(
        0,
        Math.min(top, scroll.clientHeight - rect.height)
      );
      scroll.scrollTop = Math.max(
        0,
        Math.min(
          scroll.scrollHeight - scroll.clientHeight,
          scroll.scrollTop + offset - desired
        )
      );
    };
    const observer = new ResizeObserver(adjust);
    observer.observe(results);
    observer.observe(panel);
    observer.observe(this.modalEl);
    for (const entry of Array.from(results.querySelectorAll(".df-search-hit")))
      observer.observe(entry);
    adjust();
    const frame = window.requestAnimationFrame(() => {
      if (this.stopTracking !== stop || !button3.isConnected) return;
      button3.focus({ preventScroll: true });
      button3.scrollIntoView({ block: "nearest" });
      adjust();
    });
    const stop = () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      for (const event of ["wheel", "touchstart", "keydown", "pointerdown"])
        panel.removeEventListener(event, stop);
      this.stopTracking = void 0;
    };
    this.stopTracking = stop;
    for (const event of ["wheel", "touchstart", "keydown", "pointerdown"])
      panel.addEventListener(event, stop);
  }
};

// src/todo.ts
var import_obsidian5 = require("obsidian");

// src/task-line.ts
var priorities = {
  highest: "\u{1F53A}",
  high: "\u23EB",
  medium: "\u{1F53C}",
  low: "\u{1F53D}",
  lowest: "\u23EC"
};
var taskDates = [
  ["due", "\u622A\u6B62\u65E5\u671F", "\u{1F4C5}"],
  ["start", "\u5F00\u59CB\u65E5\u671F", "\u{1F6EB}"],
  ["scheduled", "\u8BA1\u5212\u65E5\u671F", "\u23F3"],
  ["created", "\u521B\u5EFA\u65E5\u671F", "\u2795"],
  ["completion", "\u5B8C\u6210\u65E5\u671F", "\u2705"],
  ["cancelled", "\u53D6\u6D88\u65E5\u671F", "\u274C"]
];
function taskLine(fields2) {
  const title = fields2.title?.trim();
  if (!title || /[\r\n]/.test(title)) throw Error("\u8BF7\u586B\u5199\u4E00\u884C\u5F85\u529E\u5185\u5BB9");
  const status = fields2.status === "custom" ? fields2.marker : fields2.status || " ";
  if (!status || status.length !== 1 || /[\r\n[\]]/.test(status))
    throw Error("\u8BF7\u586B\u5199\u4E00\u4E2A\u6709\u6548\u7684\u81EA\u5B9A\u4E49\u72B6\u6001\u5B57\u7B26");
  const tags = fields2.tags?.split(/[\s,，]+/).filter(Boolean) ?? [];
  const parts = [
    "- [" + status + "] " + title,
    ...new Set(tags.map((tag) => tag.startsWith("#") ? tag : "#" + tag))
  ];
  const field2 = (key, emoji, value) => {
    if (value?.trim())
      parts.push(
        fields2.format === "dataview" ? `[${key}:: ${value.trim()}]` : `${emoji} ${value.trim()}`
      );
  };
  const priority = fields2.priority;
  if (Object.prototype.hasOwnProperty.call(priorities, priority))
    parts.push(
      fields2.format === "dataview" ? `[priority:: ${priority}]` : priorities[priority]
    );
  for (const [key, label2, emoji] of taskDates) {
    const date = fields2[key];
    if (date && !valid(date)) throw Error("\u8BF7\u68C0\u67E5" + label2);
    field2(key, emoji, date);
  }
  field2("repeat", "\u{1F501}", fields2.repeat);
  field2("onCompletion", "\u{1F3C1}", fields2.onCompletion);
  const id = fields2.id?.trim();
  const depends = fields2.depends?.split(/[\s,，]+/).filter(Boolean) ?? [];
  if ([id, ...depends].some((value) => value && /[\s,[\]()]/.test(value)))
    throw Error("\u4EFB\u52A1 ID \u4E0D\u80FD\u542B\u7A7A\u683C\u3001\u9017\u53F7\u6216\u62EC\u53F7");
  if (id && depends.includes(id)) throw Error("\u5F85\u529E\u4E0D\u80FD\u4F9D\u8D56\u81EA\u5DF1");
  field2("id", "\u{1F194}", id);
  field2("dependsOn", "\u26D4", [...new Set(depends)].join(","));
  return parts.join(" ");
}

// src/todo.ts
function tasksApi(app) {
  const host = app;
  return host.plugins?.plugins?.["obsidian-tasks-plugin"]?.apiV1;
}
function openTodoComposer(app, { date, theme, sections: sections2, write }) {
  const modal = new import_obsidian5.Modal(app);
  modal.setTitle("\u6DFB\u52A0\u5F85\u529E");
  let closed = false, saving = false, nativeRun = 0;
  modal.onClose = () => {
    closed = true;
  };
  const panel = modal.contentEl;
  panel.addClass("df");
  panel.addClass("df-composer");
  panel.dataset.theme = theme;
  const form = panel.createEl("form");
  const fields2 = {};
  const field2 = (parent, title2) => parent.createEl("label", { cls: "df-compose-field", text: title2 });
  const input = (parent, key, title2, type = "text", placeholder = "") => {
    const label2 = field2(parent, title2);
    if (type === "date") label2.addClass("df-compose-date");
    const element = label2.createEl("input", { type, attr: { placeholder } });
    fields2[key] = element;
    return element;
  };
  const choose = (parent, key, title2, options) => {
    const select = field2(parent, title2).createEl("select");
    for (const [value, text] of options)
      select.createEl("option", { text }).value = value;
    fields2[key] = select;
    return select;
  };
  const hero = form.createDiv({ cls: "df-compose-hero" });
  const destination = hero.createDiv({ cls: "df-compose-destination" });
  (0, import_obsidian5.setIcon)(destination.createSpan(), "calendar-check");
  destination.createSpan({ text: date });
  const title = input(hero, "title", "\u5F85\u529E\u5185\u5BB9", "text", "\u8981\u505A\u4EC0\u4E48\uFF1F");
  title.addClass("df-search");
  const basics = form.createDiv({ cls: "df-compose-grid" });
  const section = choose(
    basics,
    "section",
    "\u5199\u5165\u680F\u76EE",
    sections2.length ? sections2.map((name, index) => [String(index), label(name)]) : [["0", "\u6B63\u6587"]]
  );
  section.value = String(Math.max(0, sections2.length - 1));
  const status = choose(basics, "status", "\u72B6\u6001", [
    [" ", "\u5F85\u529E"],
    ["/", "\u8FDB\u884C\u4E2D"],
    ["x", "\u5DF2\u5B8C\u6210"],
    ["-", "\u5DF2\u53D6\u6D88"],
    ["custom", "\u81EA\u5B9A\u4E49"]
  ]);
  choose(basics, "priority", "\u4F18\u5148\u7EA7", [
    ["", "\u666E\u901A"],
    ["highest", "\u{1F53A} \u6700\u9AD8"],
    ["high", "\u23EB \u9AD8"],
    ["medium", "\u{1F53C} \u4E2D"],
    ["low", "\u{1F53D} \u4F4E"],
    ["lowest", "\u23EC \u6700\u4F4E"]
  ]);
  const [due, dueLabel] = taskDates[0];
  input(basics, due, dueLabel, "date");
  const marker2 = input(basics, "marker", "\u72B6\u6001\u5B57\u7B26", "text", "\u4F8B\u5982 >");
  marker2.setAttribute("maxlength", "1");
  marker2.parentElement.hidden = true;
  const more = form.createEl("details", { cls: "df-compose-more" });
  more.createEl("summary", { text: "\u66F4\u591A\u8BBE\u7F6E" });
  const optional = more.createDiv({ cls: "df-compose-grid" });
  for (const [key, label2] of taskDates.slice(1))
    input(optional, key, label2, "date");
  input(optional, "repeat", "\u91CD\u590D\u89C4\u5219", "text", "every week on Monday");
  input(optional, "tags", "\u6807\u7B7E", "text", "#\u5DE5\u4F5C #\u9605\u8BFB");
  input(optional, "id", "\u4EFB\u52A1 ID", "text", "\u4F8B\u5982 plan01");
  input(optional, "depends", "\u4F9D\u8D56\u4EFB\u52A1 ID", "text", "\u591A\u4E2A ID \u7528\u9017\u53F7\u5206\u9694");
  choose(optional, "onCompletion", "\u5B8C\u6210\u540E", [
    ["", "\u9ED8\u8BA4"],
    ["keep", "\u4FDD\u7559"],
    ["delete", "\u5220\u9664\u5DF2\u5B8C\u6210\u9879"]
  ]);
  choose(optional, "format", "\u5C5E\u6027\u683C\u5F0F", [
    ["emoji", "Tasks Emoji"],
    ["dataview", "Dataview"]
  ]);
  const footer = form.createDiv({ cls: "df-compose-footer" });
  const message = footer.createEl("p", {
    cls: "df-compose-error",
    attr: { role: "status" }
  });
  const buttons = footer.createDiv({ cls: "df-compose-actions" });
  const native = tasksApi(app);
  const advanced = native?.createTaskLineModal && buttons.createEl("button", { type: "button", text: "\u7528 Tasks \u65B0\u5EFA" });
  const save = buttons.createEl("button", {
    type: "submit",
    cls: "mod-cta",
    text: "\u6DFB\u52A0\u5230\u4ECA\u5929",
    attr: { "aria-label": "\u6DFB\u52A0\u5230\u4ECA\u5929" }
  });
  const store = async (line) => {
    if (saving || closed) return;
    saving = save.disabled = true;
    if (advanced) advanced.disabled = true;
    message.textContent = "";
    try {
      await write(Number(section.value), line);
      modal.close();
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      saving = save.disabled = false;
      if (advanced) advanced.disabled = false;
    }
  };
  if (advanced)
    advanced.onclick = async () => {
      const run = ++nativeRun;
      try {
        const line = await native.createTaskLineModal();
        if (!closed && run === nativeRun && line.trim()) await store(line);
      } catch (error) {
        if (!closed) message.textContent = String(error);
      }
    };
  status.onchange = () => {
    marker2.parentElement.hidden = status.value !== "custom";
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      void store(
        taskLine(
          Object.fromEntries(
            Object.entries(fields2).map(([key, control]) => [
              key,
              control.value
            ])
          )
        )
      );
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : String(error);
      if (!title.value.trim()) title.focus();
    }
  };
  modal.open();
  title.focus();
  return modal;
}

// src/markdown-input.ts
async function indentation(vault) {
  try {
    const raw = JSON.parse(
      await vault.adapter.read(vault.configDir + "/app.json")
    );
    if (raw && typeof raw === "object") {
      const width = "tabSize" in raw && typeof raw.tabSize === "number" && Number.isInteger(raw.tabSize) && raw.tabSize >= 1 && raw.tabSize <= 16 ? raw.tabSize : 4;
      return {
        width,
        unit: "useTab" in raw && raw.useTab === false ? " ".repeat(width) : "	"
      };
    }
  } catch {
  }
  return { width: 4, unit: "	" };
}
function replace(from, to, text, start = from + text.length, end = start) {
  return { from, to, text, start, end };
}
function inFence(text) {
  let fence = "";
  for (const match of text.matchAll(
    /^[ \t]*(?:>[ \t]*)*(`{3,}|~{3,})(.*)$/gm
  )) {
    if (!fence) fence = match[1];
    else if (match[1].startsWith(fence) && !match[2].trim()) fence = "";
  }
  return !!fence;
}
var marker = /^([ \t]*(?:>[ \t]*)*)([-+*]|(\d{1,9})[.)])([ \t]+)(?:\[([^\]\n])\]([ \t]+))?/;
function lineStart(value, at) {
  return at === 0 ? 0 : value.lastIndexOf("\n", at - 1) + 1;
}
function lineEnd(value, at) {
  const end = value.indexOf("\n", at);
  return end < 0 ? value.length : end;
}
function newline(value, start, end) {
  const from = lineStart(value, start);
  const left = value.slice(from, start);
  const spaces = /^[ \t]*/.exec(left)?.[0] ?? "";
  const prefix = /^[ \t]*(?:>[ \t]*)*/.exec(left)?.[0] ?? "";
  const item = marker.exec(left);
  const quoted = prefix.includes(">");
  if (!item && !quoted && !spaces) return;
  const code = inFence(value.slice(0, from));
  if (code) return replace(start, end, "\n" + (quoted ? prefix : spaces));
  const last = lineEnd(value, end);
  const empty = (length) => !left.slice(length).trim() && !value.slice(end, last).trim();
  if (item) {
    const [, indent2, bullet, number, gap, task, taskGap] = item;
    if (empty(item[0].length)) return replace(from, last, quoted ? indent2 : "");
    const next = number ? String(Number(number) + 1).padStart(number.length, "0") + bullet.slice(-1) : bullet;
    return replace(
      start,
      end,
      "\n" + indent2 + next + gap + (task === void 0 ? "" : "[ ]" + taskGap)
    );
  }
  if (quoted && empty(prefix.length))
    return replace(from, last, prefix.slice(0, prefix.lastIndexOf(">")));
  return replace(start, end, "\n" + prefix);
}
function indent(value, start, end, back, unit, width) {
  const from = lineStart(value, start);
  const to = lineEnd(
    value,
    end > start && value[end - 1] === "\n" ? end - 1 : end
  );
  const block = value.slice(from, to);
  if (!back && start === end && !marker.test(block) && value.slice(from, start).trim())
    return replace(start, end, unit);
  let offset = from, a = start, b = end;
  const text = block.split("\n").map((line) => {
    const quote = /^(?:[ \t]*>[ \t]?)+/.exec(line)?.[0] ?? "";
    const body = line.slice(quote.length);
    const at = offset + quote.length;
    offset += line.length + 1;
    const remove = back ? body.startsWith("	") ? 1 : Math.min(width, /^ */.exec(body)?.[0].length ?? 0) : 0;
    const add = back ? "" : unit;
    const delta = (pos) => pos < at ? 0 : add.length - Math.min(remove, pos - at);
    a += delta(start);
    b += delta(end);
    return quote + add + body.slice(remove);
  }).join("\n");
  return replace(from, to, text, a, b);
}
function editHistory(area, save) {
  const snapshot = () => ({
    value: area.value,
    start: area.selectionStart,
    end: area.selectionEnd
  });
  let current = snapshot();
  const undo = [], redo = [];
  let lastTime = 0, lastType = "";
  const before = () => {
    if (current.value === area.value) current = snapshot();
  };
  const record = (type = "") => {
    if (current.value !== area.value) {
      const now = Date.now();
      const combine = type === lastType && [
        "insertText",
        "deleteContentBackward",
        "deleteContentForward"
      ].includes(type) && now - lastTime < 650 && current.start === current.end && current.start === previousEnd;
      if (!combine) undo.push(current);
      current = snapshot();
      previousEnd = current.end;
      lastTime = now;
      lastType = type;
      redo.length = 0;
      const max = Math.min(
        100,
        Math.max(2, Math.floor(2e6 / Math.max(1, current.value.length)))
      );
      if (undo.length > max) undo.splice(0, undo.length - max);
    }
    save();
  };
  let previousEnd = current.end;
  const restore = (forward) => {
    const target = (forward ? redo : undo).pop();
    if (!target) return;
    (forward ? undo : redo).push(snapshot());
    current = target;
    lastType = "";
    area.value = current.value;
    area.setSelectionRange(current.start, current.end);
    save();
  };
  return { before, record, restore };
}
function markdownInput(area, options, history, close) {
  const run = (event, change) => {
    if (!change || event && !event.cancelable || area.disabled || area.readOnly)
      return;
    event?.preventDefault();
    event?.stopPropagation();
    const { from, to, text, start, end } = change;
    if (area.value.slice(from, to) === text) return;
    history.before();
    const direction = area.selectionDirection;
    area.setRangeText(text, from, to, "end");
    area.setSelectionRange(start, end, direction);
    history.record();
    close();
  };
  const restore = (event, forward) => {
    if (!event.cancelable || area.disabled || area.readOnly) return;
    event.preventDefault();
    event.stopPropagation();
    history.restore(forward);
    close();
  };
  const shiftIndent = (back, event = null) => run(
    event,
    indent(
      area.value,
      area.selectionStart,
      area.selectionEnd,
      back,
      options.unit,
      options.width
    )
  );
  return {
    shiftIndent,
    beforeinput(event) {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.inputType === "historyUndo" || event.inputType === "historyRedo")
        return restore(event, event.inputType === "historyRedo");
      history.before();
      if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph")
        run(event, newline(area.value, area.selectionStart, area.selectionEnd));
    },
    keydown(event) {
      if (event.altKey || event.isComposing || event.defaultPrevented) return;
      const { value, selectionStart: a, selectionEnd: b } = area;
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase();
        if (key === "z" || event.ctrlKey && key === "y")
          return restore(event, event.shiftKey || key === "y");
        if (event.shiftKey || key !== "b" && key !== "i") return;
        const mark = key === "b" ? "**" : "*";
        const n = mark.length;
        const selected = value.slice(a, b);
        if (a >= n && value.slice(a - n, a) === mark && value.slice(b, b + n) === mark)
          run(event, replace(a - n, b + n, selected, a - n, b - n));
        else run(event, replace(a, b, mark + selected + mark, a + n, b + n));
      } else if (event.key === "Tab") shiftIndent(event.shiftKey, event);
      else if (event.key === "Enter") {
        if (event.shiftKey) run(event, replace(a, b, "\n"));
        else run(event, newline(value, a, b));
      }
    }
  };
}

// src/wiki-suggest.ts
var import_obsidian6 = require("obsidian");
var nextId = 0;
function atCursor(value, caret) {
  const open = /\[\[([^[\]\r\n|]*)$/.exec(value.slice(0, caret));
  if (!open) return;
  const escapes = /\\+$/.exec(value.slice(0, open.index));
  if (escapes && escapes[0].length % 2) return;
  const after = value.slice(caret);
  const closed = /^[^[\]\r\n|]*(\|[^[\]\r\n]*)?\]\]/.exec(after);
  return {
    start: open.index,
    end: caret + (closed?.[0].length ?? Number(after.startsWith("]"))),
    query: open[1],
    alias: closed?.[1]
  };
}
var normalize = (value) => value.normalize("NFKC").toLowerCase();
function rank(text, query) {
  if (text === query) return 0;
  if (text.startsWith(query)) return 1;
  return text.includes(query) ? 2 : Infinity;
}
function wikiSuggest(app, area, source, remember) {
  const list = area.parentElement.createDiv({
    cls: "df-wiki-suggest",
    attr: { role: "listbox", "aria-label": "\u5E93\u5185\u94FE\u63A5" }
  });
  list.id = "df-wiki-" + ++nextId;
  list.hidden = true;
  area.setAttribute("aria-autocomplete", "list");
  area.setAttribute("aria-controls", list.id);
  let context;
  let entries;
  let choices = [];
  let active = 0;
  const close = () => {
    list.hidden = true;
    list.empty();
    area.removeAttribute("aria-activedescendant");
    context = entries = void 0;
    choices = [];
  };
  const fileLink = (file) => app.metadataCache.fileToLinktext(file, source, true);
  const notes = (query) => {
    entries ?? (entries = app.vault.getFiles().map((file) => ({
      file,
      name: file.extension === "md" ? file.basename : file.name,
      aliases: (0, import_obsidian6.parseFrontMatterAliases)(
        app.metadataCache.getFileCache(file)?.frontmatter ?? null
      ) ?? []
    })));
    return entries.flatMap(({ file, name, aliases }) => {
      const nameRank = rank(normalize(name), query);
      const pathRank = rank(normalize(file.path), query) + 2;
      const alias = aliases.find(
        (alias2) => Number.isFinite(rank(normalize(alias2), query))
      );
      const aliasRank = alias ? rank(normalize(alias), query) + 0.5 : Infinity;
      const score = Math.min(nameRank, pathRank, aliasRank);
      if (!Number.isFinite(score)) return [];
      const display = aliasRank === score ? alias : void 0;
      return [
        {
          title: display || name,
          detail: file.path,
          score: score + (file.extension === "md" ? 0 : 0.25),
          link: () => fileLink(file) + (display && !context?.alias ? "|" + display : "")
        }
      ];
    }).sort(
      (a, b) => a.score - b.score || a.title.localeCompare(b.title) || a.detail.localeCompare(b.detail)
    );
  };
  const sections2 = (target, query) => {
    const file = target ? app.metadataCache.getFirstLinkpathDest(target, source) : app.vault.getAbstractFileByPath(source);
    if (!(file instanceof import_obsidian6.TFile)) return [];
    const cache = app.metadataCache.getFileCache(file);
    const keys = query.startsWith("^") ? Object.keys(cache?.blocks || {}).map((id) => "^" + id) : (cache?.headings || []).map(({ heading }) => heading);
    return [...new Set(keys)].filter((name) => normalize(name).includes(query)).map((name) => ({
      title: name,
      detail: file.path,
      link: () => (target ? fileLink(file) : "") + "#" + name
    }));
  };
  const select = (index) => {
    const option = choices[index];
    if (!context || !option || area.disabled || area.readOnly) return;
    const { start, end, alias } = context;
    area.setRangeText(
      "[[" + option.link() + (alias || "") + "]]",
      start,
      end,
      "end"
    );
    close();
    remember();
    area.focus({ preventScroll: true });
  };
  const highlight = (scrolled = false) => {
    for (const [index, option2] of Array.from(list.children).entries())
      option2.setAttribute("aria-selected", String(index === active));
    const option = list.children[active];
    if (option) {
      area.setAttribute("aria-activedescendant", option.id);
      if (scrolled) option.scrollIntoView({ block: "nearest" });
    } else area.removeAttribute("aria-activedescendant");
  };
  const update = () => {
    context = !area.readOnly && !area.disabled && area.selectionStart === area.selectionEnd ? atCursor(area.value, area.selectionStart) : void 0;
    if (!context) return close();
    const split = context.query.indexOf("#");
    choices = (split < 0 ? notes(normalize(context.query.trim())) : sections2(
      context.query.slice(0, split).trim(),
      normalize(context.query.slice(split + 1).trim())
    )).slice(0, 8);
    active = 0;
    list.empty();
    list.hidden = !choices.length;
    for (const [index, item] of choices.entries()) {
      const option = list.createEl("button", {
        type: "button",
        attr: { role: "option", id: list.id + "-" + index }
      });
      option.tabIndex = -1;
      option.createSpan({ text: item.title });
      if (item.detail) option.createEl("small", { text: item.detail });
      option.onpointerdown = (event) => event.preventDefault();
      option.onclick = () => select(index);
    }
    highlight();
  };
  const keydown = (event) => {
    if (list.hidden || event.ctrlKey || event.metaKey || event.altKey)
      return false;
    if (event.key === "Escape") close();
    else if (event.key === "Enter" || event.key === "Tab") {
      if (event.shiftKey) return false;
      select(active);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      active = (active + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
      highlight(true);
    } else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  return { update, close, keydown };
}

// src/view.ts
var MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
var WEEKDAYS = "Mon Tue Wed Thu Fri Sat Sun".split(" ");
var TYPE = "daily-folio";
var themes = {
  mist: "\u96FE\u84DD",
  vellum: "\u5BA3\u7EB8",
  grove: "\u677E\u5EAD",
  ember: "\u591C\u706F",
  iris: "\u66AE\u7D2B",
  native: "\u8DDF\u968F Obsidian"
};
function button(el, text, fn, icon = "", cls = "") {
  const b = el.createEl("button", {
    cls: "df-btn " + cls,
    attr: { "aria-label": text, title: text }
  });
  if (icon) (0, import_obsidian7.setIcon)(b, icon);
  if (!icon || cls.includes("label")) b.createSpan({ text });
  b.onclick = () => {
    void fn();
  };
  return b;
}
var Folio = class extends import_obsidian7.ItemView {
  constructor(leaf, p) {
    super(leaf);
    this.p = p;
    this.selected = day();
    this.mode = 0;
    this.dates = [];
    this.data = [];
    this.written = [];
    this.compact = false;
    this.phone = false;
    this.pending = [];
    this.overdue = 0;
    this.frame = 0;
    this.size = 0;
    this.ready = false;
    this.target = "";
    this.lastDay = day();
    this.indent = { unit: "	", width: 4 };
    this.todoPage = 0;
    this.taskDay = "";
    this.pendingEdit = 0;
    this.cards = /* @__PURE__ */ new Map();
    this.offsets = [0];
    this.columns = 1;
    this.cells = /* @__PURE__ */ new Map();
    this.buffered = false;
  }
  get config() {
    return JSON.stringify([
      this.p.opts.folder,
      this.p.opts.dateFormat,
      this.p.opts.sections,
      this.p.opts.template
    ]);
  }
  getViewType() {
    return TYPE;
  }
  getDisplayText() {
    return "\u62FE\u65E5 \xB7 Daily Folio";
  }
  getIcon() {
    return "calendar-heart";
  }
  async onOpen() {
    void indentation(this.app.vault).then((options) => {
      this.indent = options;
    });
    const c = this.contentEl;
    c.empty();
    c.addClass("df");
    this.toolbar = c.createDiv({ cls: "df-toolbar" });
    const layout = c.createDiv({ cls: "df-layout" });
    this.side = layout.createDiv({ cls: "df-side" });
    this.scroll = layout.createDiv({ cls: "df-reader" });
    this.cal = this.scroll.createDiv({ cls: "df-cal" });
    this.canvas = this.scroll.createDiv({ cls: "df-canvas" });
    c.onclick = (event) => {
      const target = event.target;
      if (target.matches(
        ".df-toolbar, .df-toolbar-actions, .df-layout, .df-side, .df-reader, .df-canvas, .df-entry, .df-cal, .df-cal .df-head, .df-cal .df-spacer, .df-month, .df-month > span, .df-month > small"
      ))
        this.openCalendar();
    };
    this.scroll.onscroll = () => this.queuePaint();
    this.measure = new ResizeObserver((entries) => this.measured(entries));
    this.register(() => this.measure?.disconnect());
    const ro = new ResizeObserver(() => {
      this.compact = c.clientWidth < 830;
      this.phone = c.clientWidth <= 600;
      this.update();
    });
    ro.observe(c);
    this.register(() => ro.disconnect());
    this.ready = true;
    this.update();
    this.p.previewSourceOnce();
  }
  async onClose() {
    this.ready = false;
    this.searchModal?.dispose();
    this.calendarModal?.close();
    this.todoModal?.close();
    this.memory?.owner.unload();
    this.memory = void 0;
    this.historyReader?.close();
    this.historyModal?.close();
    this.contentEl.onclick = null;
    this.measure?.disconnect();
    this.frame && window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.endEdit();
    this.closeHover();
    this.clearCards();
    this.contentEl.empty();
  }
  go(d, mode = 0) {
    if (!valid(d)) return;
    this.closeHover();
    this.selected = d;
    this.mode = mode;
    this.target = d;
    this.p.catalog.focus(d.slice(0, 7));
    this.update();
  }
  bar() {
    const t = this.toolbar;
    t.empty();
    ["\u65E5\u8BB0\u6D41", "\u6708\u89C8", "\u62FC\u8D34", "\u6D1E\u5BDF"].forEach((s, i) => {
      const tab = button(
        t,
        s,
        () => {
          this.target = "";
          this.mode = i;
          if (i === 3) {
            this.todoPage = 0;
            this.side.scrollTop = 0;
          }
          this.update();
          this.scroll.scrollTop = 0;
          this.paint();
        },
        "",
        this.mode === i ? "active" : ""
      );
      tab.setAttribute("aria-pressed", String(this.mode === i));
      if (i === 3 && this.overdue) {
        tab.createSpan({
          cls: "df-alert",
          text: this.overdue > 99 ? "99+" : String(this.overdue)
        });
        tab.title = "\u6709 " + this.overdue + " \u9879\u903E\u671F";
        tab.setAttribute("aria-label", "\u6D1E\u5BDF\uFF0C" + tab.title);
      }
    });
    const actions = t.createDiv({ cls: "df-toolbar-actions" });
    button(actions, "\u6253\u5F00\u65E5\u5386", () => this.openCalendar(), "calendar-days");
    if (this.compact || this.p.opts.focus) {
      button(actions, "\u968F\u673A\u56DE\u987E", () => this.randomDay(), "shuffle");
      button(actions, "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929", () => this.history(day()), "history");
    }
    button(actions, "\u4ECA\u5929", () => this.go(day()));
    if (this.p.sync.active) {
      const icon = button(
        actions,
        "\u540C\u6B65\u72B6\u6001",
        () => this.p.sync.ui.panel(),
        "cloud",
        "df-sync-icon"
      );
      this.p.sync.icon(icon);
    }
    button(actions, "\u641C\u7D22", () => this.search(), "search");
    button(
      actions,
      "\u4E3B\u9898\u4E0E\u5E03\u5C40",
      () => {
        const menu = new import_obsidian7.Menu();
        for (const [k, v] of Object.entries(themes))
          menu.addItem(
            (it) => it.setTitle(v).setChecked(k === this.p.opts.theme).onClick(() => {
              this.p.opts.theme = k;
              this.p.save();
            })
          );
        menu.addItem(
          (it) => it.setTitle("\u65E5\u8BB0\u6A21\u677F").setIcon("list").onClick(() => this.p.configureSections())
        );
        menu.addItem(
          (it) => it.setTitle("\u65E5\u8BB0\u6765\u6E90").setIcon("folder-open").onClick(() => this.p.configureSource())
        );
        menu.addSeparator();
        menu.addItem(
          (it) => it.setTitle("\u4E13\u6CE8\u6A21\u5F0F").setChecked(this.p.opts.focus).onClick(() => {
            this.p.opts.focus = !this.p.opts.focus;
            this.p.save();
          })
        );
        menu.showAtPosition(this.position());
      },
      "palette"
    );
  }
  position() {
    const r = this.toolbar.getBoundingClientRect();
    return { x: r.right - 150, y: r.bottom };
  }
  search() {
    this.searchModal?.dispose();
    this.closeHover();
    const modal = new JournalSearch(this.p, this.selected, this.leaf);
    this.searchModal = modal;
    modal.open();
    modal.focusKeyword();
  }
  calendar() {
    this.drawCalendar(
      this.cal,
      this.selected,
      (d) => this.go(d),
      (d) => this.go(d, this.mode)
    );
  }
  openCalendar() {
    if (this.calendarModal) return;
    const modal = this.calendarModal = new import_obsidian7.Modal(this.app);
    modal.setTitle("\u8DF3\u5230\u65E5\u671F");
    const panel = modal.contentEl;
    panel.addClass("df");
    panel.addClass("df-calendar-popup");
    panel.dataset.theme = this.p.opts.theme;
    const select = (d) => {
      modal.close();
      this.go(d, this.mode === 3 ? 0 : this.mode);
    };
    const navigate = (d) => this.drawCalendar(panel, d, select, navigate, true);
    modal.onClose = () => {
      this.calendarModal = void 0;
    };
    modal.open();
    navigate(this.selected);
  }
  drawCalendar(el, d, select, navigate, popup = false) {
    el.empty();
    const t = dateOf(d), m = d.slice(0, 7);
    const head = el.createDiv({ cls: "df-head" });
    if (popup) {
      const jump = head.createEl("input", {
        type: "month",
        attr: { "aria-label": "\u8DF3\u5230\u5E74\u6708" },
        value: m
      });
      jump.onchange = () => {
        const target = jump.value + "-01";
        if (valid(target)) navigate(target);
      };
    } else {
      const title = head.createEl("button", {
        type: "button",
        cls: "df-month-title",
        text: MONTHS[t.getMonth()] + " ",
        attr: { "aria-label": "\u6253\u5F00\u65E5\u5386\uFF0C" + m, "aria-haspopup": "dialog" }
      });
      title.createEl("em", { text: String(t.getFullYear()) });
      title.onclick = () => this.openCalendar();
    }
    const month = (n) => navigate(day(new Date(t.getFullYear(), t.getMonth() + n, 1, 12)));
    head.createDiv({ cls: "df-spacer" });
    button(head, "\u4E0A\u6708", () => month(-1), "chevron-left");
    button(head, "\u4E0B\u6708", () => month(1), "chevron-right");
    const grid = el.createDiv({ cls: "df-month" });
    for (const s of WEEKDAYS) grid.createEl("small", { text: s });
    const start = (dateOf(m + "-01").getDay() + 6) % 7;
    for (let n = 0; n < start; n++) grid.createSpan();
    for (let n = 1; n <= 31; n++) {
      const k = m + "-" + pad(n);
      if (!valid(k)) break;
      const b = button(
        grid,
        String(n),
        () => select(k),
        "",
        k === this.selected ? "active" : ""
      );
      b.title = k;
      if (k === this.selected) b.setAttribute("aria-current", "date");
      if (this.p.catalog.rows.get(k)?.count) b.addClass("marked");
    }
  }
  stats() {
    const a = this.side;
    a.empty();
    if (this.mode !== 3 && (this.compact || this.p.opts.focus)) {
      this.memory?.owner.unload();
      this.memory = void 0;
      return;
    }
    const { rows, paths } = this.p.catalog;
    const m = this.selected.slice(0, 7), today = day();
    const month = this.written.filter((k) => k.startsWith(m));
    let chain = 0;
    for (let d = rows.get(today)?.count ? today : shift(today, -1); rows.get(d)?.count; d = shift(d, -1))
      chain++;
    const card = a.createDiv({ cls: "df-card" });
    const stats = card.createDiv({ cls: "df-numbers" });
    [
      [paths.size, "\u65E5\u671F\u6587\u4EF6"],
      [month.length, "\u672C\u6708\u5199\u8FC7"],
      [chain, "\u8FDE\u7EED\u5929\u6570"]
    ].forEach(([n, l]) => {
      const e = stats.createDiv();
      e.createEl("strong", { text: Number(n).toLocaleString() });
      e.createEl("small", { text: String(l) });
    });
    this.heatmap(card, today);
    this.memories(a);
    this.todos(a, today);
    if (rows.size !== paths.size)
      a.createEl("small", { text: "\u5DF2\u7D22\u5F15 " + rows.size + " / " + paths.size });
  }
  memories(a) {
    const earlier = this.earlier(this.selected);
    const { rows, paths } = this.p.catalog;
    const key = JSON.stringify([
      this.selected,
      this.config,
      !!this.written.length,
      earlier.length,
      earlier.slice(0, 3).map((k) => [k, paths.get(k), rows.get(k)?.stamp])
    ]);
    if (this.memory?.key === key) {
      a.appendChild(this.memory.el);
      return;
    }
    this.memory?.owner.unload();
    const owner = new import_obsidian7.Component();
    owner.load();
    const memory = a.createDiv({ cls: "df-card df-years" });
    this.memory = { key, owner, el: memory };
    button(
      memory,
      "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929",
      () => this.go(day()),
      "history",
      "label df-today"
    );
    memory.createEl("small", { text: this.selected.slice(5) });
    if (this.written.length)
      button(
        memory,
        "\u968F\u673A\u56DE\u987E",
        () => {
          this.randomDay();
        },
        "shuffle",
        "label df-random"
      );
    this.years(memory, earlier.slice(0, 3), owner);
    if (!earlier.length || earlier.length > 3)
      button(
        memory,
        earlier.length ? "\u67E5\u770B\u5168\u90E8\u5F80\u5E74\u8BB0\u5F55" : "\u770B\u770B\u5F80\u5E74\u8FD9\u4E00\u5468",
        () => this.history(this.selected, !earlier.length)
      );
  }
  heatmap(card, today) {
    const days = heatWindow(today, this.selected);
    const heat = card.createDiv({ cls: "df-heat" });
    const monday = weekStart(this.selected);
    const month = (d) => MONTHS[Number(d.slice(5, 7)) - 1];
    const weekday = (i) => WEEKDAYS[i % 7];
    const place = (el, col, row) => {
      el.style.gridColumn = String(col + 2);
      el.style.gridRow = String(row + 2);
    };
    for (const i of [0, 2, 4, 6]) {
      const w = heat.createSpan({ text: weekday(i) });
      place(w, -1, i);
    }
    let lastMonth = -4;
    days.forEach((d, i) => {
      const col = Math.floor(i / 7);
      if ((d <= today || this.selected > today) && (!i && Number(d.slice(-2)) <= 10 || d.endsWith("-01"))) {
        if (col - lastMonth >= 3) {
          const name = heat.createSpan({
            text: month(d),
            cls: "df-heat-month"
          });
          place(name, col, -1);
          if (col >= 18) name.addClass("df-heat-right");
          if (d.slice(0, 7) === today.slice(0, 7)) name.addClass("df-current");
          lastMonth = col;
        }
      }
      const n = this.p.catalog.rows.get(d)?.count || 0;
      const label2 = [d, weekday(i), d === today ? "\u4ECA\u5929" : "", n + " \u5B57\u7B26"].filter(Boolean).join(" \xB7 ");
      const cell = button(
        heat,
        label2,
        () => this.go(d),
        "",
        "h" + (n > 500 ? 5 : n > 200 ? 4 : n > 80 ? 3 : n ? 2 : 1)
      );
      cell.empty();
      place(cell, col, i % 7);
      if (d === today) cell.setAttribute("aria-current", "date");
      if (d === this.selected) cell.addClass("df-selected");
      if (d > today && !n) cell.addClass("df-future");
    });
    const short = (d) => d.slice(5).replace("-", ".");
    card.createDiv({
      cls: "df-heat-week",
      text: short(monday) + " \u2013 " + short(shift(monday, 6))
    });
  }
  imageFile(path, source) {
    if (!imagePath(path)) return null;
    const file = this.app.vault.getAbstractFileByPath(path) || this.app.metadataCache?.getFirstLinkpathDest(path, source);
    return file instanceof import_obsidian7.TFile && imagePath(file.path) ? file : null;
  }
  photo(host, file, cls) {
    host.createEl("img", {
      cls,
      attr: {
        loading: "lazy",
        decoding: "async",
        alt: file.name,
        src: this.app.vault.getResourcePath(file)
      }
    });
  }
  todos(side, today) {
    const card = side.createDiv({ cls: "df-card df-todos" });
    const head = card.createDiv({ cls: "df-head" });
    head.createEl("b", { text: "\u5F85\u529E" });
    const count = head.createEl("small");
    count.title = "\u8FD1 30 \u5929\u672A\u5B8C\u6210\u7684\u5F85\u529E";
    if (this.overdue) {
      card.addClass("df-has-overdue");
      head.createSpan({
        cls: "df-alert",
        text: this.overdue + " \u9879\u903E\u671F",
        attr: { role: "status" }
      });
    }
    head.createDiv({ cls: "df-spacer" });
    button(head, "\u6DFB\u52A0\u4ECA\u5929\u7684\u5F85\u529E", () => this.addTodo(), "plus");
    const limit = 5;
    const total = this.pending.length;
    const list = card.createDiv({ cls: "df-todo-list" });
    const start = this.todoPage * limit;
    for (const { d, task, title: subject, due, late } of this.pending.slice(
      start,
      start + limit
    )) {
      const row = list.createDiv({ cls: "df-todo" });
      const check = row.createEl("input", {
        type: "checkbox",
        attr: { "aria-label": "\u5B8C\u6210 " + task.text }
      });
      check.indeterminate = !!task.inProgress;
      if (task.inProgress) {
        check.setAttribute("aria-checked", "mixed");
        check.setAttribute("aria-label", "\u8FDB\u884C\u4E2D\uFF0C\u6807\u8BB0\u5B8C\u6210 " + task.text);
      }
      check.onchange = async () => {
        check.disabled = true;
        check.removeAttribute("aria-checked");
        try {
          if (this.active?.d === d) throw Error("\u8BF7\u5148\u4FDD\u5B58\u6216\u6536\u8D77\u5F53\u5929\u7684\u7F16\u8F91");
          await this.p.finishTodo(d, task);
        } catch (e) {
          check.checked = false;
          check.indeterminate = !!task.inProgress;
          if (task.inProgress) check.setAttribute("aria-checked", "mixed");
          check.disabled = false;
          new import_obsidian7.Notice(String(e));
        }
      };
      const title = subject.replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/(\*\*|__|~~|\x60)(.+?)\1/g, "$2");
      const link3 = button(row, title, () => this.go(d), "", "df-todo-link");
      link3.title = d + " \xB7 " + task.text;
      if (late) row.addClass("df-late");
      const when = late ? "\u903E\u671F " + late + " \u5929" : due === today ? "\u4ECA\u5929\u622A\u6B62" : due ? due.slice(5).replace("-", ".") + " \u622A\u6B62" : "";
      if (when) link3.setAttribute("aria-label", title + "\uFF0C" + when);
      link3.createEl("small", {
        text: when || (d === today ? "\u4ECA\u5929" : d.slice(0, 4) === today.slice(0, 4) ? d.slice(5).replace("-", ".") : d.slice(2).replaceAll("-", "."))
      });
      if (task.inProgress)
        row.createEl("small", { cls: "df-todo-progress", text: "\u8FDB\u884C\u4E2D" });
    }
    count.textContent = String(total);
    const pages = Math.ceil(total / limit);
    if (this.todoPage && this.todoPage >= pages) {
      this.todoPage = Math.max(0, pages - 1);
      card.remove();
      this.todos(side, today);
      return;
    }
    if (!total) card.createEl("small", { text: "\u6CA1\u6709\u5F85\u529E\u4E8B\u9879" });
    if (pages > 1) {
      const nav = card.createDiv({ cls: "df-todo-nav" });
      const turn = (n) => {
        this.todoPage += n;
        this.stats();
      };
      button(nav, "\u4E0A\u4E00\u9875\u5F85\u529E", () => turn(-1), "chevron-left").disabled = !this.todoPage;
      nav.createEl("small", { text: this.todoPage + 1 + " / " + pages });
      button(nav, "\u4E0B\u4E00\u9875\u5F85\u529E", () => turn(1), "chevron-right").disabled = this.todoPage === pages - 1;
    }
  }
  addTodo() {
    const d = day();
    const { folder, sections: sections2 } = this.p.opts;
    const path = this.p.path(d);
    this.todoModal?.close();
    this.todoModal = openTodoComposer(this.app, {
      date: d,
      theme: this.p.opts.theme,
      sections: sections2,
      write: async (i, line) => {
        if (this.active?.d === d) throw Error("\u8BF7\u5148\u4FDD\u5B58\u6216\u6536\u8D77\u4ECA\u5929\u7684\u7F16\u8F91");
        if (folder !== this.p.opts.folder || sections2 !== this.p.opts.sections || day() !== d)
          throw Error("\u65E5\u671F\u6216\u680F\u76EE\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00");
        if (sections2.length && !sections2[i]) throw Error("\u8BF7\u9009\u62E9\u5199\u5165\u680F\u76EE");
        const file = this.app.vault.getAbstractFileByPath(path);
        const base = file instanceof import_obsidian7.TFile ? await this.app.vault.read(file) : null;
        await this.p.write(d, i, line, folder, base, false, path);
        this.todoPage = 0;
      }
    });
  }
  randomDay() {
    const candidates = this.written.filter((k) => k !== this.selected);
    const d = candidates[Math.floor(Math.random() * candidates.length)] || this.written[0];
    if (d) this.go(d);
  }
  earlier(d, around = false) {
    return historyDates(d, this.dates, around).filter((date) => {
      const row = this.p.catalog.rows.get(date);
      return !row || row.count || row.cover;
    });
  }
  clearCards() {
    for (const card of this.cards.values()) {
      this.dispose(card);
    }
    this.cards.clear();
  }
  closeHover() {
    window.clearTimeout(this.hoverTimer);
    this.removePopupEvents?.();
    this.removePopupEvents = void 0;
    this.popup?.remove();
    this.popup = void 0;
    this.source = void 0;
    this.hoverRender?.unload();
    this.hoverRender = void 0;
  }
  async markdown(host, md, path, owner) {
    host.addClass("df-md");
    host.addClass("markdown-rendered");
    try {
      await import_obsidian7.MarkdownRenderer.render(this.app, md, host, path, owner);
      for (const check of host.querySelectorAll(
        'input.task-list-item-checkbox[data-task="/"], .task-list-item[data-task="/"] > input.task-list-item-checkbox, .task-list-item[data-task="/"] > p > input.task-list-item-checkbox'
      )) {
        check.checked = false;
        check.indeterminate = true;
        check.setAttribute("aria-label", "\u8FDB\u884C\u4E2D");
      }
      if (!host.isConnected || host.closest(".df-hover")) return;
      for (const link3 of host.querySelectorAll(
        "a.internal-link"
      )) {
        const dest = link3.dataset.href || link3.getAttribute("href");
        if (!dest) continue;
        this.attachPreview(
          link3,
          () => this.app.metadataCache.getFirstLinkpathDest(
            dest.split("#")[0] || path,
            path
          )
        );
      }
    } catch {
      host.textContent = "\u9884\u89C8\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6253\u5F00\u539F\u6587";
    }
  }
  attachPreview(anchor, resolve) {
    const show = () => {
      if (this.source === anchor && this.popup) return;
      const file = resolve();
      if (!(file instanceof import_obsidian7.TFile)) return;
      this.closeHover();
      this.source = anchor;
      const renderPreview = async () => {
        if (!anchor.isConnected || this.source !== anchor) return;
        const doc = anchor.ownerDocument;
        const pop = this.popup = doc.body.createDiv({ cls: "df df-hover" });
        pop.dataset.theme = this.p.opts.theme;
        pop.setAttribute("role", "dialog");
        const head = pop.createDiv({ cls: "df-head" });
        head.createEl("strong", {
          text: file.basename || file.path.split("/").pop()?.replace(/\.md$/, "")
        });
        head.createDiv({ cls: "df-spacer" });
        button(head, "\u5173\u95ED\u9884\u89C8", () => this.closeHover(), "x");
        const content = pop.createDiv({ cls: "df-hover-body" });
        const r = anchor.getBoundingClientRect(), w = doc.documentElement.clientWidth, h = doc.documentElement.clientHeight;
        const x = r.right + pop.offsetWidth + 8 < w ? r.right - 1 : r.left - pop.offsetWidth + 1;
        pop.style.left = Math.max(8, Math.min(w - pop.offsetWidth - 8, x)) + "px";
        pop.style.top = Math.max(8, Math.min(h - Math.min(550, h * 0.7) - 10, r.top - 28)) + "px";
        const outside = (e) => {
          if (!pop.contains(e.target) && !anchor.contains(e.target))
            this.closeHover();
        };
        const escape = (e) => {
          if (e.key === "Escape") this.closeHover();
        };
        doc.addEventListener("pointerdown", outside, true);
        doc.addEventListener("keydown", escape, true);
        this.removePopupEvents = () => {
          doc.removeEventListener("pointerdown", outside, true);
          doc.removeEventListener("keydown", escape, true);
        };
        const owner = this.hoverRender = new import_obsidian7.Component();
        owner.load();
        try {
          if (file.extension && file.extension !== "md") {
            if (/^(png|webp|gif|jpeg|jpg|avif)$/i.test(file.extension))
              content.createEl("img", {
                attr: {
                  src: this.app.vault.getResourcePath(file),
                  alt: file.basename
                }
              });
            else content.createEl("small", { text: "\u70B9\u51FB\u94FE\u63A5\u6253\u5F00\u9644\u4EF6" });
            return;
          }
          const raw = await this.app.vault.cachedRead(file);
          if (this.popup === pop)
            await this.markdown(
              content,
              readable(raw) || "\u6682\u65E0\u6B63\u6587",
              file.path,
              owner
            );
        } catch {
          content.textContent = "\u65E0\u6CD5\u8BFB\u53D6\u7B14\u8BB0";
        }
      };
      this.hoverTimer = window.setTimeout(() => {
        void renderPreview();
      }, 160);
    };
    anchor.onmouseenter = show;
    anchor.onfocus = show;
    anchor.onmouseleave = () => {
      if (this.source === anchor && !this.popup) this.closeHover();
    };
  }
  years(host, dates, owner, exit) {
    const catalog = this.p.catalog;
    for (const k of dates) {
      const path = catalog.paths.get(k);
      const file = path ? this.app.vault.getAbstractFileByPath(path) : null;
      const card = host.createDiv({ cls: "df-history-card" });
      const b = button(
        card,
        k,
        () => {
          this.closeHover();
          exit?.();
          this.go(k);
        },
        "calendar-days",
        "label df-year"
      );
      b.removeAttribute("title");
      this.attachPreview(b, () => file instanceof import_obsidian7.TFile ? file : null);
      const row = catalog.rows.get(k);
      const actions = card.createDiv({ cls: "df-history-actions" });
      const addCover = (cover) => {
        const image = this.imageFile(cover, path || "");
        if (image) {
          this.photo(card, image, "df-history-photo");
          card.appendChild(actions);
        }
      };
      if (row) addCover(row.cover);
      if (file instanceof import_obsidian7.TFile)
        void Promise.resolve(this.app.vault.cachedRead(file)).then((raw) => {
          if (!card.isConnected || catalog !== this.p.catalog || catalog.paths.get(k) !== path)
            return;
          if (!row) addCover(coverOf(raw));
          const weather = savedWeather(raw);
          if (weather)
            b.after(
              card.createEl("small", {
                cls: "df-weather-saved",
                text: weather
              })
            );
          const lines = monthExcerpt(raw, this.p.opts.sections, true);
          let excerpt = lines[0];
          for (const line of lines.slice(1)) {
            if (excerpt.length >= 150) break;
            excerpt += "  \n" + line;
          }
          if (excerpt !== "\u6682\u65E0\u6B63\u6587") {
            const preview = card.createDiv({ cls: "df-history-excerpt" });
            card.appendChild(actions);
            return this.markdown(preview, excerpt, file.path, owner);
          }
        }).catch(() => {
        });
      if (file instanceof import_obsidian7.TFile)
        button(
          actions,
          "\u9605\u8BFB\u5168\u6587",
          () => this.readHistory(k, file),
          "book-open",
          "label"
        );
    }
  }
  readHistory(date, file) {
    this.closeHover();
    this.historyReader?.close();
    const modal = this.historyReader = new import_obsidian7.Modal(this.app);
    modal.setTitle("\u5F80\u5E74\u65E5\u8BB0 \xB7 " + date);
    const panel = modal.contentEl;
    panel.addClass("df");
    panel.addClass("df-history-reader");
    panel.dataset.theme = this.p.opts.theme;
    const actions = panel.createDiv({ cls: "df-history-actions" });
    button(
      actions,
      "\u6253\u5F00\u539F\u6587",
      () => {
        modal.close();
        this.historyModal?.close();
        void this.original(date);
      },
      "external-link",
      "label"
    );
    const content = panel.createDiv({ cls: "df-history-full" });
    content.textContent = "\u6B63\u5728\u8BFB\u53D6\u65E5\u8BB0\u2026";
    const owner = new import_obsidian7.Component();
    owner.load();
    modal.onClose = () => {
      this.closeHover();
      owner.unload();
      this.historyReader = void 0;
    };
    modal.open();
    void Promise.resolve(this.app.vault.cachedRead(file)).then((raw) => {
      if (this.historyReader !== modal) return;
      content.empty();
      return this.markdown(
        content,
        readable(raw) || "\u6682\u65E0\u6B63\u6587",
        file.path,
        owner
      );
    }).catch(() => {
      if (this.historyReader === modal)
        content.textContent = "\u65E0\u6CD5\u8BFB\u53D6\u65E5\u8BB0\uFF0C\u8BF7\u6253\u5F00\u539F\u6587";
    });
  }
  history(d, around = false) {
    this.historyModal?.close();
    const m = new import_obsidian7.Modal(this.app);
    this.historyModal = m;
    m.setTitle("\u5386\u53F2\u4E0A\u7684\u4ECA\u5929 \xB7 " + d.slice(5));
    const panel = m.contentEl;
    panel.addClass("df");
    panel.dataset.theme = this.p.opts.theme;
    const controls = panel.createDiv({ cls: "df-history-switch" });
    const same = button(controls, "\u5F80\u5E74\u540C\u65E5", () => render(false));
    const week = button(controls, "\u5F80\u5E74\u8FD9\u4E00\u5468", () => render(true));
    const cards = panel.createDiv({ cls: "df-history-list" });
    let owner;
    const render = (range) => {
      this.closeHover();
      same.setAttribute("aria-pressed", String(!range));
      week.setAttribute("aria-pressed", String(range));
      owner?.unload();
      owner = new import_obsidian7.Component();
      owner.load();
      cards.empty();
      const dates = this.earlier(d, range);
      if (!dates.length)
        cards.createEl("p", {
          text: range ? "\u5F80\u5E74\u524D\u540E\u4E09\u5929\u90FD\u6CA1\u6709\u8BB0\u5F55" : "\u8FD9\u4E00\u5929\u8FD8\u6CA1\u6709\u5F80\u5E74\u8BB0\u5F55"
        });
      this.years(cards, dates, owner, () => m.close());
    };
    m.onClose = () => {
      this.closeHover();
      owner?.unload();
      this.historyModal = void 0;
    };
    m.open();
    render(around);
  }
  openMonth() {
    this.go(day(), 1);
  }
  writeToday() {
    this.go(day());
    void this.edit(day(), Math.max(0, this.p.opts.sections.length - 1));
  }
  endEdit() {
    ++this.pendingEdit;
    this.active?.detach?.();
    this.active?.el.remove();
    this.active = void 0;
    this.buffered = true;
  }
  fitPhoneEditor(el, area) {
    const host = this.contentEl;
    const viewport = host.ownerDocument.defaultView?.visualViewport;
    const fit = () => {
      if (viewport) {
        const rect = host.getBoundingClientRect();
        const top = Math.max(0, viewport.offsetTop - rect.top);
        const bottom = Math.max(
          0,
          rect.bottom - viewport.offsetTop - viewport.height
        );
        el.setCssProps({
          "--df-edit-top": top + "px",
          "--df-edit-bottom": bottom + "px"
        });
      }
      if (area.selectionStart === area.value.length)
        area.scrollTop = area.scrollHeight;
    };
    host.addClass("df-writing");
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      host.toggleClass("df-writing", false);
      observer.disconnect();
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
    };
  }
  async edit(d, i) {
    if (this.active?.d === d) {
      this.active.area.focus();
      return;
    }
    const names = this.p.opts.sections, config = this.config;
    const token = ++this.pendingEdit;
    const folder = this.p.opts.folder, path = this.p.path(d), draft = "daily-folio-section:" + path + ":" + (names[i] === void 0 ? "body" : "heading:" + label(names[i]));
    const file = this.app.vault.getAbstractFileByPath(path);
    try {
      const base = file instanceof import_obsidian7.TFile ? await this.app.vault.read(file) : null;
      const indent2 = this.indent;
      if (!this.ready || config !== this.config || token !== this.pendingEdit || this.mode || !this.data.includes(d))
        return;
      const section = base === null ? null : editable(base, i, names);
      const initial = section?.value ?? "";
      const legacy = "daily-folio-inline:" + path + ":" + i;
      const readDraft = (key) => {
        const value = this.app.loadLocalStorage(key);
        if (value && typeof value === "object" && "text" in value && typeof value.text === "string" && "initial" in value && typeof value.initial === "string")
          return { text: value.text, initial: value.initial };
      };
      const previous = readDraft(legacy);
      if (previous && previous.initial === initial && !readDraft(draft)) {
        this.app.saveLocalStorage(draft, previous);
        this.app.saveLocalStorage(legacy, null);
      }
      const saved = readDraft(draft);
      this.endEdit();
      if (this.p.opts.nativeEditor && file instanceof import_obsidian7.TFile && section && !saved) {
        this.update();
        const leaf = this.app.workspace.getLeaf("tab");
        await leaf.openFile(file, { active: true, state: { mode: "source" } });
        if (leaf.view instanceof import_obsidian7.MarkdownView && leaf.view.file?.path === path) {
          const editor = leaf.view.editor;
          const raw = editor.getValue();
          const current = editable(raw, i, names);
          if (current) {
            const offset = !current.value && current.end < raw.length && raw.slice(0, current.end).endsWith("\n\n") ? current.end - 1 : current.end;
            const pos = editor.offsetToPos(offset);
            editor.setCursor(pos);
            editor.scrollIntoView({ from: pos, to: pos }, true);
          }
          editor.focus();
        }
        return;
      }
      const phone = this.phone || import_obsidian7.Platform.isMobile;
      const el = phone ? this.contentEl.createDiv({ cls: "df-edit df-edit-phone" }) : this.canvas.createDiv({ cls: "df-entry df-edit" });
      const head = el.createDiv({ cls: "df-head" });
      head.createEl("b", {
        text: d + " \xB7 " + (i === names.length ? "\u6B63\u6587" : label(names[i]))
      });
      head.createDiv({ cls: "df-spacer" });
      const area = el.createEl("textarea", {
        cls: "df-inline",
        placeholder: this.p.opts.prompt ? this.p.opts.prompt : "\u5728\u8FD9\u91CC\u5199\u4E0B Markdown\u2026"
      });
      area.style.tabSize = String(indent2.width);
      const footer = el.createDiv({ cls: "df-editor-footer" });
      const hint = footer.createEl("small", {
        text: phone ? "" : "\u2318 / Ctrl + Enter \u4FDD\u5B58 \xB7 Esc \u6536\u8D77\u5E76\u4FDD\u7559\u8349\u7A3F"
      });
      const conflict = saved && saved.initial !== initial;
      area.value = saved?.text ?? initial;
      if (conflict)
        hint.textContent = "\u539F\u6587\u5DF2\u53D8\u5316\uFF0C\u65E7\u8349\u7A3F\u4EC5\u4F9B\u590D\u5236\u3002\u4E22\u5F03\u8349\u7A3F\u540E\u91CD\u65B0\u7F16\u8F91\u3002";
      else if (saved) hint.textContent = "\u5DF2\u6062\u590D\u672C\u673A\u8349\u7A3F";
      if (phone && hint.textContent) head.after(hint);
      this.active = { config, d, el, area };
      const finish = () => {
        if (this.active?.el === el) {
          this.endEdit();
          this.update();
        }
      };
      const insert = async (image) => {
        if (save.disabled || area.readOnly || this.active?.el !== el) return;
        links.close();
        const start = area.selectionStart, end = area.selectionEnd;
        area.readOnly = save.disabled = discard.disabled = upload.disabled = true;
        try {
          const attachment = await saveImage(this.app, path, d, image);
          if (this.active?.el !== el || config !== this.config)
            throw Error("\u7F16\u8F91\u5DF2\u5173\u95ED\uFF0C\u56FE\u7247\u5DF2\u4FDD\u5B58\u5728 " + attachment.path);
          const link3 = this.app.fileManager.generateMarkdownLink(
            attachment,
            path
          );
          area.setRangeText(
            link3.startsWith("!") ? link3 : "!" + link3,
            start,
            end,
            "end"
          );
          remember();
          area.focus({ preventScroll: true });
        } catch (e) {
          new import_obsidian7.Notice(String(e));
        } finally {
          area.readOnly = save.disabled = discard.disabled = upload.disabled = false;
        }
      };
      const upload = button(
        phone ? footer : head,
        "\u63D2\u5165\u56FE\u7247",
        filePicker(el, (file2) => void insert(file2)),
        "image-plus"
      );
      upload.disabled = !!conflict;
      pasteImages(area, (file2) => void insert(file2));
      const discard = button(head, "\u53D6\u6D88", () => {
        this.app.saveLocalStorage(draft, null);
        finish();
      });
      discard.title = "\u53D6\u6D88\u7F16\u8F91\u5E76\u4E22\u5F03\u6B64\u8349\u7A3F";
      const save = button(
        head,
        "\u4FDD\u5B58",
        async () => {
          if (save.disabled) return;
          if (area.value === initial) {
            finish();
            return;
          }
          save.disabled = discard.disabled = area.disabled = true;
          try {
            if (config !== this.config)
              throw Error("\u680F\u76EE\u8BBE\u7F6E\u5DF2\u4FEE\u6539\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
            await this.p.write(d, i, area.value, folder, base, true, path);
            if (readDraft(draft)?.text === area.value)
              this.app.saveLocalStorage(draft, null);
            finish();
          } catch (err) {
            new import_obsidian7.Notice(String(err), 8e3);
          } finally {
            save.disabled = discard.disabled = area.disabled = false;
          }
        },
        "",
        "active"
      );
      save.disabled = !!conflict;
      area.readOnly = !!conflict;
      const history = editHistory(
        area,
        () => this.app.saveLocalStorage(
          draft,
          area.value === initial ? null : { initial, text: area.value }
        )
      );
      const remember = () => history.record();
      const links = wikiSuggest(this.app, area, path, remember);
      const markdown = markdownInput(area, indent2, history, links.close);
      let composing = false;
      if (phone && !conflict) {
        for (const back of [true, false]) {
          const control = button(
            footer,
            back ? "\u51CF\u5C11\u7F29\u8FDB" : "\u589E\u52A0\u7F29\u8FDB",
            () => {
              if (composing || area.disabled || area.readOnly) return;
              area.focus({ preventScroll: true });
              markdown.shiftIndent(back);
            },
            back ? "indent-decrease" : "indent-increase"
          );
          control.onpointerdown = (event) => event.preventDefault();
        }
      }
      if (phone) {
        footer.createDiv({ cls: "df-spacer" });
        footer.append(save);
        save.onpointerdown = (event) => event.preventDefault();
      }
      area.addEventListener("beforeinput", (event) => {
        if (!composing) markdown.beforeinput(event);
      });
      area.oninput = (event) => {
        if (composing || event?.isComposing) return;
        history.record(event?.inputType);
        links.update();
      };
      area.addEventListener("compositionstart", () => {
        composing = true;
        history.before();
        links.close();
      });
      area.addEventListener("compositionend", () => {
        composing = false;
        remember();
        links.update();
      });
      area.onclick = () => {
        if (!composing) links.update();
      };
      area.onkeyup = (event) => {
        if (!composing && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
          links.update();
      };
      area.onblur = links.close;
      area.onkeydown = (e) => {
        if (composing || e.isComposing) return;
        if (links.keydown(e)) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          finish();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          save.click();
          return;
        }
        markdown.keydown(e);
      };
      area.setSelectionRange(area.value.length, area.value.length);
      if (phone) this.active.detach = this.fitPhoneEditor(el, area);
      this.paint();
      area.focus({ preventScroll: true });
      if (!phone) el.scrollIntoView({ block: "nearest" });
    } catch (e) {
      new import_obsidian7.Notice(String(e));
    }
  }
  async original(d) {
    const f = this.app.vault.getAbstractFileByPath(
      this.p.catalog.paths.get(d) || ""
    );
    if (f instanceof import_obsidian7.TFile) await this.app.workspace.getLeaf("tab").openFile(f);
    else new import_obsidian7.Notice("\u627E\u4E0D\u5230\u539F\u6587");
  }
  queuePaint() {
    if (this.frame || !this.ready) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = 0;
      this.paint();
    });
  }
  rebuild() {
    this.columns = this.mode === 2 && !this.phone ? 2 : 1;
    const offsets = [0];
    for (let i = 0; i < this.data.length; i += this.columns) {
      const d = this.data[i];
      const height = this.mode ? this.size : this.active?.d === d && !this.active.detach ? 400 : this.cells.get(d) || this.size;
      offsets.push(offsets[offsets.length - 1] + height);
    }
    this.offsets = offsets;
    this.canvas.style.height = Math.max(this.size, offsets[offsets.length - 1]) + "px";
  }
  capture() {
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const row = rowAt(this.offsets, top);
    return {
      key: this.data[row * this.columns],
      delta: top - this.offsets[row],
      top
    };
  }
  restore(a) {
    if (!a.key || a.top <= 0) return;
    const j = this.data.indexOf(a.key);
    if (j < 0) return;
    const row = Math.floor(j / this.columns);
    this.scroll.scrollTop = this.cal.offsetHeight + this.offsets[row] + Math.min(a.delta, this.offsets[row + 1] - this.offsets[row] - 1);
  }
  measured(entries) {
    if (!this.ready || this.mode) return;
    let changed = false;
    for (const entry of entries) {
      const el = entry.target, d = el.dataset.date;
      if (!d || this.cards.get(d)?.el !== el || !el.isConnected) continue;
      const h = Math.ceil(
        entry.borderBoxSize?.[0]?.blockSize || el.offsetHeight
      );
      if (h > 0 && h !== this.cells.get(d)) {
        this.cells.set(d, h);
        changed = true;
      }
    }
    if (changed) {
      this.buffered = true;
      this.queuePaint();
    }
  }
  update() {
    if (!this.ready) return;
    const { catalog, opts } = this.p;
    const anchor = this.capture();
    if (this.selected === this.lastDay) this.selected = day();
    this.lastDay = day();
    const el = this.contentEl;
    el.dataset.theme = opts.theme;
    el.toggleClass("df-alone", this.compact || opts.focus);
    el.toggleClass("df-insight", this.mode === 3);
    this.dates = Array.from(catalog.paths.keys()).sort().reverse();
    this.written = this.dates.filter((d) => catalog.rows.get(d)?.count);
    const prefix = this.selected.slice(0, 7);
    const dates = new Set(this.dates);
    dates.add(this.lastDay);
    if (!this.mode) {
      dates.add(this.selected);
      if (this.active) dates.add(this.active.d);
    }
    this.data = Array.from(dates).filter((d) => !this.mode || d.startsWith(prefix)).sort().reverse();
    if (this.active && (this.mode || !this.data.includes(this.active.d) || this.active.config !== this.config))
      this.endEdit();
    if (this.lastDay !== this.taskDay) {
      this.taskDay = this.lastDay;
      this.todoPage = 0;
    }
    this.pending = pendingTasks(
      this.dates,
      catalog.rows,
      this.lastDay,
      shift(this.lastDay, -29)
    );
    this.overdue = this.pending.filter((t) => t.late > 0).length;
    this.bar();
    this.calendar();
    this.stats();
    this.size = this.mode === 1 ? 106 : this.mode === 2 ? this.phone ? 258 : 210 : this.compact ? 270 : 240;
    this.rebuild();
    if (this.target) {
      const j = this.data.indexOf(this.target);
      this.scroll.scrollTop = j > 0 ? this.cal.offsetHeight + this.offsets[Math.floor(j / this.columns)] : 0;
      this.target = "";
    } else this.restore(anchor);
    this.paint();
  }
  dispose(card) {
    this.measure?.unobserve?.(card.el);
    card.el.remove();
    try {
      card.owner.unload();
    } catch (e) {
      console.warn("Daily Folio renderer cleanup", e);
    }
  }
  paint() {
    if (!this.ready) return;
    if (this.mode === 3) {
      this.clearCards();
      return;
    }
    if (this.buffered) {
      const anchor = this.capture();
      this.buffered = false;
      this.rebuild();
      this.restore(anchor);
    }
    if (this.active && !this.active.detach) {
      const j = this.data.indexOf(this.active.d);
      this.active.el.style.top = this.offsets[j] + "px";
    }
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const first = Math.max(0, rowAt(this.offsets, top) - 3) * this.columns;
    const end = Math.min(
      this.data.length,
      (rowAt(this.offsets, top + this.scroll.clientHeight) + 4) * this.columns
    );
    this.canvas.querySelector(".df-empty")?.remove();
    if (!this.data.length)
      this.canvas.createEl("p", { cls: "df-empty", text: "\u6682\u65E0\u5339\u914D\u8BB0\u5F55" });
    const keep = new Set(this.data.slice(first, end));
    if (this.active) keep.delete(this.active.d);
    for (const [d, card] of this.cards)
      if (!keep.has(d)) {
        this.cards.delete(d);
        this.dispose(card);
      }
    for (let j = first; j < end; j++) {
      const d = this.data[j];
      if (!keep.has(d)) continue;
      const summary = this.p.catalog.rows.get(d);
      const signature = [
        this.mode,
        this.config,
        summary?.stamp,
        summary?.todos.length,
        this.p.catalog.paths.has(d),
        summary?.cover ?? (!this.p.catalog.paths.has(d) ? this.p.draftCover(d) : ""),
        this.lastDay,
        d === this.lastDay && this.p.opts.city ? JSON.stringify([this.p.opts.city, weatherSlot()]) : ""
      ].join("/");
      let card = this.cards.get(d);
      if (!card || card.signature !== signature) {
        if (card) this.dispose(card);
        const el = this.canvas.createDiv({
          cls: "df-entry df-mode" + this.mode
        });
        el.dataset.date = d;
        const owner = new import_obsidian7.Component();
        owner.load();
        card = { el, owner, signature };
        this.cards.set(d, card);
        if (!this.mode) {
          el.style.minHeight = (this.cells.get(d) || this.size) + "px";
          this.measure?.observe(el);
        }
        void this.renderDay(d, el, owner).catch(() => {
          el.createEl("small", { text: "\u9884\u89C8\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6253\u5F00\u539F\u6587" });
        }).finally(() => {
          if (!this.mode && this.cards.get(d)?.el === el) {
            el.style.removeProperty("min-height");
          }
        });
      }
      card.el.style.top = this.offsets[Math.floor(j / this.columns)] + "px";
      if (this.mode) card.el.style.height = this.size + "px";
      card.el.style.left = this.columns === 2 && j % 2 ? "50%" : "0";
    }
  }
  chooseCover(d, base, cover) {
    const folder = this.p.opts.folder;
    const modal = new import_obsidian7.Modal(this.app);
    modal.setTitle(d + " \xB7 " + (cover ? "\u66F4\u6362\u5C01\u9762" : "\u9009\u62E9\u5C01\u9762"));
    const panel = modal.contentEl;
    const source = this.p.path(d);
    const doc = panel.ownerDocument;
    let closed = false, busy = false;
    modal.onClose = () => {
      closed = true;
    };
    const apply = async (value) => {
      if (busy || closed) return;
      busy = true;
      panel.setAttribute("aria-busy", "true");
      let attachment = "";
      try {
        let path;
        if (typeof value === "string") path = value;
        else {
          const blob = await value;
          if (closed || source !== this.p.path(d)) return;
          attachment = (await saveImage(this.app, source, d, blob, this.p.opts.coverFolder)).path;
          if (closed) throw Error("\u5DF2\u5173\u95ED\u5C01\u9762\u9009\u62E9");
          path = attachment;
        }
        await this.p.setCover(d, folder, base, path, source);
        modal.close();
      } catch (e) {
        new import_obsidian7.Notice(
          String(e) + (attachment ? "\uFF0C\u56FE\u7247\u4FDD\u5B58\u5728 " + attachment : "")
        );
      } finally {
        busy = false;
        panel.removeAttribute("aria-busy");
      }
    };
    const actions = panel.createDiv({ cls: "df-image-actions" });
    const upload = (file) => void apply(file);
    button(actions, "\u4E0A\u4F20\u56FE\u7247", filePicker(panel, upload), "upload", "label");
    button(
      actions,
      "\u7C98\u8D34\u56FE\u7247",
      () => {
        if (!busy) void apply(clipboardImage(doc));
      },
      "clipboard-paste",
      "label"
    ).title = "\u7C98\u8D34\u56FE\u7247 \xB7 \u2318 / Ctrl + V";
    pasteImages(panel, upload);
    const current = this.imageFile(cover, source);
    if (current)
      button(
        actions,
        "\u590D\u5236\u56FE\u7247",
        async () => {
          try {
            await copyImage(this.app, doc, current);
            new import_obsidian7.Notice("\u5C01\u9762\u5DF2\u590D\u5236");
          } catch (e) {
            new import_obsidian7.Notice(String(e));
          }
        },
        "copy",
        "label"
      );
    const input = panel.createEl("input", {
      type: "search",
      cls: "df-search",
      placeholder: "\u641C\u7D22\u5E93\u5185\u56FE\u7247\u540D\u79F0\u6216\u8DEF\u5F84"
    });
    const grid = panel.createDiv({ cls: "df-picker" });
    const controls = panel.createDiv({ cls: "df-picker-controls" });
    if (cover) button(controls, "\u79FB\u9664\u5C01\u9762", () => void apply(""));
    controls.createDiv({ cls: "df-spacer" });
    const files = this.app.vault.getFiles().filter((f) => imagePath(f.path)).sort((a, b) => b.stat.mtime - a.stat.mtime);
    const limit = 18;
    let offset = 0, matches2 = files;
    const prev = button(
      controls,
      "\u4E0A\u4E00\u9875",
      () => {
        offset -= limit;
        render();
      },
      "chevron-left"
    );
    const page = controls.createEl("small");
    const next = button(
      controls,
      "\u4E0B\u4E00\u9875",
      () => {
        offset += limit;
        render();
      },
      "chevron-right"
    );
    const render = () => {
      grid.empty();
      if (!matches2.length)
        grid.createEl("p", {
          text: files.length ? "\u6CA1\u6709\u5339\u914D\u7684\u56FE\u7247" : "\u4E0A\u4F20\u56FE\u7247\u6216\u6309 \u2318 / Ctrl + V \u7C98\u8D34\u3002"
        });
      for (const f of matches2.slice(offset, offset + limit)) {
        const tile = button(grid, f.path, () => void apply(f.path));
        tile.empty();
        this.photo(tile, f, "df-thumb");
        tile.createSpan({ text: f.name });
      }
      grid.scrollTop = 0;
      prev.disabled = offset === 0;
      next.disabled = offset + limit >= matches2.length;
      page.textContent = matches2.length ? 1 + offset / limit + " / " + Math.ceil(matches2.length / limit) : "";
    };
    input.oninput = () => {
      const q = input.value.trim().toLowerCase();
      matches2 = files.filter((f) => f.path.toLowerCase().includes(q));
      offset = 0;
      render();
    };
    render();
    modal.open();
    input.focus();
  }
  showWeather(line, d, raw) {
    const saved = savedWeather(raw);
    if (d !== day()) {
      if (saved)
        line.createEl("small", { cls: "df-weather-saved", text: saved });
      return;
    }
    const city = this.p.opts.city;
    const chip = button(
      line,
      "\u5929\u6C14",
      () => {
        weatherSettings(this.p);
      },
      "cloud-sun",
      "df-weather"
    );
    if (!city && !saved) return;
    chip.addClass("has-reading");
    const label2 = chip.createSpan({ text: saved || city?.name });
    chip.title = saved || "\u6B63\u5728\u83B7\u53D6\u5929\u6C14";
    if (!city) return;
    void this.p.weather.current(city).then((now) => {
      if (!chip.isConnected) return;
      const value = [city.name, now.label, now.temperature + "\xB0C"].filter(Boolean).join(" ");
      chip.empty();
      (0, import_obsidian7.setIcon)(chip, now.icon);
      chip.createSpan({ text: value });
      chip.title = value + " \xB7 Open-Meteo";
      chip.setAttribute("aria-label", "\u5929\u6C14 \xB7 " + value);
    }).catch(() => {
      label2.setText(saved || "\u5929\u6C14\u6682\u4E0D\u53EF\u7528");
      chip.title = "\u5929\u6C14\u6682\u4E0D\u53EF\u7528";
    });
  }
  async renderDay(d, row, owner) {
    const path = this.p.catalog.paths.get(d);
    const mode = this.mode;
    const open = () => mode ? this.go(d) : path ? void this.original(d) : void this.edit(d, Math.max(0, this.p.opts.sections.length - 1));
    const line = row.createDiv({ cls: "df-head" });
    if (mode === 1) {
      const date = button(line, d, open, "", "df-date");
      date.empty();
      date.createEl("strong", { text: d.slice(-2) });
      date.createEl("small", {
        text: d === day() ? "\u4ECA\u5929" : WEEKDAYS[(dateOf(d).getDay() + 6) % 7]
      });
    } else
      button(line, d + (d === day() ? " \xB7 \u4ECA\u5929" : ""), open, "", "df-date");
    const file = path && this.app.vault.getAbstractFileByPath(path);
    const raw = file instanceof import_obsidian7.TFile ? await this.app.vault.cachedRead(file) : "";
    if (row.parentElement !== this.canvas) return;
    if (!mode) this.showWeather(line, d, raw);
    line.createDiv({ cls: "df-spacer" });
    const names = this.p.opts.sections;
    const cover = path ? coverOf(raw) : this.p.draftCover(d);
    const image = this.imageFile(cover, path || "");
    if (!mode) {
      if (d === day() && !path)
        button(
          line,
          "\u5199\u4ECA\u5929",
          () => this.writeToday(),
          "pen-line",
          "label df-write"
        );
      button(
        line,
        cover ? "\u66F4\u6362\u6216\u79FB\u9664\u5C01\u9762" : "\u6DFB\u52A0\u5C01\u9762",
        () => this.chooseCover(d, path ? raw : null, cover),
        cover ? "image" : "image-plus"
      );
      if (image) this.photo(row, image, "df-cover");
      else if (cover)
        row.createEl("small", { text: "\u627E\u4E0D\u5230\u5C01\u9762\u56FE\u7247\uFF0C\u53EF\u91CD\u65B0\u9009\u62E9" });
    }
    if (mode && image) this.photo(row, image, "df-cover");
    if (mode && !path) {
      button(
        row,
        "\u5199\u4ECA\u5929",
        () => this.writeToday(),
        "pen-line",
        "label df-write"
      );
      return;
    }
    if (mode) {
      const md = mode === 1 ? monthExcerpt(raw, names).join("  \n") : readable(raw);
      const preview = row.createDiv({ cls: "df-excerpt" });
      preview.tabIndex = 0;
      preview.onclick = (e) => {
        if (!e.target.closest("a")) open();
      };
      preview.onkeydown = (e) => {
        if (e.key === "Enter") open();
      };
      await this.markdown(preview, md || "\u67E5\u770B\u65E5\u8BB0", path || "", owner);
      return;
    }
    if (!path)
      row.createEl("small", {
        text: cover ? "\u5C01\u9762\u5DF2\u6682\u5B58\uFF0C\u4FDD\u5B58\u6B63\u6587\u540E\u4E00\u8D77\u5199\u5165\u65E5\u8BB0" : "\u4FDD\u5B58\u6B63\u6587\u540E\u624D\u4F1A\u521B\u5EFA\u65E5\u8BB0"
      });
    const parts = previewSections(raw, names);
    const renders = [];
    for (let i = 0; i < parts.length; i++) {
      const text = parts[i];
      if (names.length && i === names.length && !text) continue;
      const part = row.createDiv({ cls: "df-part" });
      const edit = () => {
        this.closeHover();
        void this.edit(d, i);
      };
      const name = i === names.length ? "\u6B63\u6587" : label(names[i]);
      if (i < names.length) {
        const title = button(part, name, edit, "", "label");
        const link3 = names[i].match(/\[\[([^|\]]+)/)?.[1];
        if (link3)
          this.attachPreview(
            title,
            () => this.app.metadataCache.getFirstLinkpathDest(link3, path || "")
          );
      }
      const body = part.createDiv({ cls: "df-body" });
      body.tabIndex = 0;
      body.setAttribute("aria-label", "\u7F16\u8F91" + name);
      body.onclick = (e) => {
        if (e.target.closest("a,button,input,video,audio") || body.ownerDocument.getSelection()?.isCollapsed === false)
          return;
        edit();
      };
      body.onkeydown = (e) => {
        if (e.key === "Enter" && e.target === body) edit();
      };
      if (text) renders.push(this.markdown(body, text, path || "", owner));
      else body.createEl("small", { text: "\u70B9\u51FB\u5199\u5165\u2026" });
    }
    await Promise.all(renders);
  }
};

// src/journal-source.ts
var import_obsidian8 = require("obsidian");
var moment = import_obsidian8.moment;
var defaultDateFormat = "YYYY-MM-DD";
var JournalSource = class {
  constructor(folder, format) {
    this.folder = folder;
    this.format = format;
    if (folder && !checkFolder(folder)) throw Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u5E93\u5185\u76F8\u5BF9\u76EE\u5F55");
    if (!format || format.length > 150) throw Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u65E5\u671F\u683C\u5F0F");
    for (const date of ["2024-02-29", "2025-01-03", "2026-12-31"]) {
      if (this.key(this.path(date)) !== date)
        throw Error("\u65E5\u671F\u683C\u5F0F\u5FC5\u987B\u80FD\u552F\u4E00\u8BC6\u522B\u5E74\u3001\u6708\u3001\u65E5\uFF0C\u4F8B\u5982 YYYY/YYYY-MM-DD");
    }
  }
  path(date) {
    if (!valid(date)) throw Error("\u65E5\u8BB0\u65E5\u671F\u65E0\u6548");
    const name = this.format === defaultDateFormat ? date : moment(date, defaultDateFormat, "en", true).locale(moment.locale()).format(this.format);
    if (!checkFolder(name) || name.toLowerCase().endsWith(".md"))
      throw Error("\u65E5\u671F\u683C\u5F0F\u751F\u6210\u4E86\u65E0\u6548\u8DEF\u5F84\uFF0C\u8BF7\u7701\u7565 .md \u540E\u7F00");
    return (this.folder ? this.folder + "/" : "") + name + ".md";
  }
  key(path) {
    const prefix = this.folder ? this.folder + "/" : "";
    if (!path.startsWith(prefix) || !path.endsWith(".md")) return "";
    const name = path.slice(prefix.length, -3);
    if (this.format === defaultDateFormat) return valid(name) ? name : "";
    const parsed = moment(name, this.format, true);
    if (!parsed.isValid() || parsed.format(this.format) !== name) return "";
    const date = day(parsed.toDate());
    return valid(date) ? date : "";
  }
};
async function officialDailyNotes(app) {
  const { adapter, configDir } = app.vault;
  try {
    const raw = await adapter.read(configDir + "/daily-notes.json");
    const options = JSON.parse(raw);
    if (!options || typeof options !== "object" || Array.isArray(options))
      return null;
    const path = (value) => typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
    return {
      folder: path(options.folder),
      format: typeof options.format === "string" ? options.format.trim() || defaultDateFormat : defaultDateFormat,
      template: path(options.template)
    };
  } catch {
    try {
      const enabled = JSON.parse(
        await adapter.read(configDir + "/core-plugins.json")
      );
      if (Array.isArray(enabled) ? enabled.includes("daily-notes") : enabled && typeof enabled === "object" && "daily-notes" in enabled && enabled["daily-notes"] === true)
        return { folder: "", format: defaultDateFormat, template: "" };
    } catch {
    }
    return null;
  }
}

// src/legacy-template.ts
var import_obsidian9 = require("obsidian");
function stamp(file) {
  const { ctime, mtime, size } = file.stat;
  return JSON.stringify([file.path, ctime, mtime, size]);
}
var guardKey = "daily-folio-blank-migration-v1";
var settingsKey = "daily-folio-settings";
var blocked = "blocked";
var failureKey = /* @__PURE__ */ Symbol.for("daily-folio.blank-migration.failed-vaults");
var session = window;
var failedVaults = session[failureKey] ?? (session[failureKey] = /* @__PURE__ */ new WeakSet());
var LegacyTemplate = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.pending = false;
    this.closed = false;
    this.ready = Promise.resolve();
  }
  prepare(previous) {
    const { opts } = this.plugin;
    const path = opts.template;
    if (!path || previous === null) return;
    const { app } = this.plugin;
    let guard;
    try {
      guard = app.loadLocalStorage(guardKey);
    } catch {
      this.deny();
      return;
    }
    if (failedVaults.has(app.vault) || (previous === void 0 ? guard != null : guard !== previous)) {
      this.deny();
      return;
    }
    if (previous === void 0) {
      const claimed = this.guard(blocked);
      const recorded = this.persist(null);
      if (!claimed || !recorded) {
        this.warn(claimed || recorded);
        return;
      }
    }
    this.pending = true;
    this.ready = new Promise((resolve) => {
      this.begin = () => resolve(
        this.pending && !this.closed ? this.inspect(path, previous) : void 0
      );
    });
  }
  start() {
    this.begin?.();
    this.begin = void 0;
  }
  guard(value) {
    const { app } = this.plugin;
    try {
      app.saveLocalStorage(guardKey, value);
      return app.loadLocalStorage(guardKey) === value;
    } catch {
      return false;
    }
  }
  warn(durable) {
    if (!durable) failedVaults.add(this.plugin.app.vault);
    new import_obsidian9.Notice(
      durable ? "\u65E0\u6CD5\u786E\u8BA4\u65E7\u7A7A\u6A21\u677F\uFF0C\u5DF2\u505C\u7528\u517C\u5BB9\u3002\u8BF7\u68C0\u67E5\u672C\u673A\u5B58\u50A8\u5E76\u91CD\u65B0\u9009\u62E9\u6709\u5185\u5BB9\u7684\u6A21\u677F\uFF0C\u6216\u6E05\u9664\u6A21\u677F\u8DEF\u5F84\u3002" : "\u672C\u673A\u65E0\u6CD5\u4FDD\u5B58\u6A21\u677F\u68C0\u67E5\u7ED3\u679C\uFF0C\u672C\u6B21\u7981\u7528\u7A7A\u6A21\u677F\u517C\u5BB9\u3002\u91CD\u542F\u540E\u53EF\u80FD\u4E22\u5931\u6B64\u72B6\u6001\uFF0C\u8BF7\u5148\u6062\u590D\u5B58\u50A8\u5E76\u786E\u8BA4\u6A21\u677F\u5185\u5BB9\u6216\u6E05\u9664\u8DEF\u5F84\u3002",
      0
    );
  }
  deny() {
    const claimed = this.guard(blocked);
    const recorded = this.persist(null);
    if (!claimed || !recorded) this.warn(claimed || recorded);
    else failedVaults.delete(this.plugin.app.vault);
  }
  persist(value) {
    const { opts, app } = this.plugin;
    opts.legacyBlank = value;
    try {
      app.saveLocalStorage(settingsKey, opts);
      const saved = app.loadLocalStorage(settingsKey);
      if (saved?.template === opts.template && saved?.legacyBlank === value)
        return true;
      opts.legacyBlank = null;
      return false;
    } catch {
      opts.legacyBlank = null;
      return false;
    }
  }
  async inspect(path, previous) {
    const { vault } = this.plugin.app;
    try {
      const file = vault.getAbstractFileByPath(path);
      if (!(file instanceof import_obsidian9.TFile) || file.path !== path || file.extension !== "md")
        return this.revoke();
      const id = stamp(file);
      if (previous !== void 0 && id !== previous) return this.revoke();
      const raw = await vault.read(file);
      if (this.closed || !this.pending) return;
      if (raw.trim() || vault.getAbstractFileByPath(path) !== file || stamp(file) !== id)
        return this.revoke();
      this.pending = false;
      if (previous === void 0 && (!this.persist(id) || !this.guard(id))) {
        this.deny();
        return;
      }
      this.file = file;
    } catch {
      this.revoke();
    }
  }
  changed(path, folder = false) {
    const target = this.plugin.opts.template;
    if (target === path || folder && target.startsWith(path + "/"))
      this.revoke();
  }
  allows(file) {
    return !!this.file && this.file === file && stamp(file) === this.plugin.opts.legacyBlank;
  }
  revoke() {
    if (this.closed) return;
    this.pending = false;
    this.file = void 0;
    if (this.plugin.opts.legacyBlank !== null) this.deny();
  }
  close() {
    this.closed = true;
    this.start();
    this.file = void 0;
  }
};

// src/template-picker.ts
var import_obsidian10 = require("obsidian");
var missing = "\u627E\u4E0D\u5230\u6A21\u677F\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002";
async function readTemplate(plugin, path, date = day(), allowLegacy = false) {
  const vault = plugin.app.vault;
  const legacy = plugin.legacy;
  await legacy.ready;
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof import_obsidian10.TFile) || file.path !== path) {
    legacy.changed(path);
    if (vault.getMarkdownFiles().some((f) => f.path.toLowerCase() === path.toLowerCase()))
      throw Error("\u8DEF\u5F84\u5927\u5C0F\u5199\u4E0D\u7B26\uFF0C\u8BF7\u9009\u62E9\u5B9E\u9645\u8DEF\u5F84\u3002");
    throw Error(missing);
  }
  if (file.extension.toLowerCase() !== "md")
    throw Error("\u8BF7\u9009\u62E9 Markdown \u6587\u4EF6\u3002");
  let raw;
  try {
    raw = await vault.read(file);
  } catch {
    throw Error("\u65E0\u6CD5\u8BFB\u53D6\u6A21\u677F\uFF0C\u8BF7\u68C0\u67E5\u6587\u4EF6\u6743\u9650\u6216\u91CD\u65B0\u9009\u62E9\u3002");
  }
  if (file.path !== path || vault.getAbstractFileByPath(path)?.path !== path) {
    legacy.changed(path);
    throw Error(missing);
  }
  if (raw.trim() || !legacy.allows(file)) legacy.changed(path);
  if (!raw.trim()) {
    if (allowLegacy && legacy.allows(file)) return null;
    throw Error("\u6A21\u677F\u5185\u5BB9\u4E3A\u7A7A\uFF0C\u8BF7\u8865\u5145\u5185\u5BB9\u6216\u66F4\u6362\u6A21\u677F");
  }
  return template(raw, date);
}
async function templateFolder(app) {
  const { adapter, configDir } = app.vault;
  try {
    const config = JSON.parse(
      await adapter.read(configDir + "/templates.json")
    );
    return typeof config.folder === "string" ? config.folder.replace(/^\/+|\/+$/g, "") : "";
  } catch {
    return "";
  }
}
function action(parent, text, fn) {
  const button3 = parent.createEl("button", { text, type: "button" });
  button3.onclick = fn;
  return button3;
}
function confirmClear(app, clear) {
  const m = new import_obsidian10.Modal(app);
  m.setTitle("\u6E05\u9664\u6A21\u677F\u8DEF\u5F84\uFF1F");
  m.contentEl.createEl("p", {
    text: "\u4EC5\u6E05\u9664\u672C\u673A\u8DEF\u5F84\uFF0C\u4FDD\u7559\u6587\u4EF6\u3001\u680F\u76EE\u548C\u5DF2\u6709\u65E5\u8BB0\u3002"
  });
  const row = m.contentEl.createDiv({ cls: "df-template-actions" });
  action(row, "\u53D6\u6D88", () => m.close());
  action(row, "\u786E\u8BA4\u6E05\u9664", () => {
    m.close();
    clear();
  });
  m.open();
}
function pickTemplate(plugin, accept) {
  const { app } = plugin;
  const m = new import_obsidian10.Modal(app);
  m.setTitle("\u9009\u62E9\u6A21\u677F");
  const panel = m.contentEl;
  panel.addClass("df-template-picker");
  let revision = 0;
  let closed = false;
  m.onClose = () => {
    closed = true;
    revision++;
  };
  const bar = panel.createDiv({ cls: "df-template-actions" });
  const cancel = action(bar, "\u53D6\u6D88", () => m.close());
  const query = bar.createEl("input", {
    type: "search",
    attr: {
      placeholder: "\u5168\u5E93\u641C\u7D22\u6587\u4EF6\u540D\u6216\u8DEF\u5F84",
      "aria-label": "\u641C\u7D22\u6587\u4EF6\u540D\u6216\u8DEF\u5F84"
    }
  });
  action(bar, "\u6E05\u7A7A", () => {
    query.value = "";
    render();
  });
  const status = panel.createDiv({ attr: { role: "status" } });
  const list = panel.createDiv({ cls: "df-template-list" });
  let files = [];
  const folders = /* @__PURE__ */ new Set();
  const parent = (path) => path.substring(0, path.lastIndexOf("/"));
  const children = /* @__PURE__ */ new Map();
  let current = "";
  const nav = panel.createDiv({ cls: "df-template-actions" });
  const go = (path) => {
    current = path;
    query.value = "";
    render();
  };
  action(nav, "\u5E93\u6839", () => go(""));
  const up = action(nav, "\u4E0A\u7EA7", () => go(parent(current)));
  const location = nav.createEl("strong");
  panel.append(status, list);
  function select(path) {
    const id = ++revision;
    status.textContent = "\u6B63\u5728\u68C0\u67E5\u6A21\u677F\u2026";
    void readTemplate(plugin, path).then(
      () => {
        if (id !== revision) return;
        m.close();
        accept(path);
      },
      (error) => {
        if (id === revision) {
          status.textContent = error.message;
          action(status, "\u91CD\u8BD5", () => select(path));
          action(status, "\u66F4\u6362", () => go(parent(path)));
        }
      }
    );
  }
  function render() {
    revision++;
    status.textContent = "";
    list.empty();
    const key = query.value.toLowerCase();
    location.textContent = key ? "\u5168\u5E93\u641C\u7D22" : "/" + current;
    up.disabled = !current;
    const matches2 = key ? files.filter((path) => path.toLowerCase().includes(key)) : children.get(current) ?? [];
    if (!matches2.length) {
      status.textContent = files.length ? key ? "\u6CA1\u6709\u641C\u7D22\u7ED3\u679C\uFF0C\u8BF7\u6E05\u7A7A\u641C\u7D22\u3002" : "\u5F53\u524D\u76EE\u5F55\u6CA1\u6709\u53EF\u9009\u6587\u4EF6\u3002" : "\u8BF7\u5148\u5728\u5E93\u5185\u521B\u5EFA Markdown \u6587\u4EF6";
      return;
    }
    let offset = 0;
    function more() {
      const end = Math.min(matches2.length, offset + 80);
      for (; offset < end; offset++) {
        const path = matches2[offset];
        if (folders.has(path)) {
          action(
            list,
            "\u{1F4C1} " + path.slice(path.lastIndexOf("/") + 1),
            () => go(path)
          );
          continue;
        }
        const row = action(list, "", () => select(path));
        row.createEl("strong", { text: path.slice(path.lastIndexOf("/") + 1) });
        row.createEl("small", { text: path });
      }
      if (offset < matches2.length) {
        const next = action(list, "\u663E\u793A\u66F4\u591A", () => {
          next.remove();
          more();
        });
      }
    }
    more();
    list.scrollTop = 0;
  }
  query.oninput = render;
  m.open();
  cancel.focus();
  void templateFolder(app).then((folder) => {
    if (closed) return;
    files = app.vault.getMarkdownFiles().map((f) => f.path).sort();
    for (const f of app.vault.getAllFolders?.() ?? [])
      if (f.path !== "/") folders.add(f.path);
    for (const file of files) {
      for (let dir = parent(file); dir && !folders.has(dir); dir = parent(dir))
        folders.add(dir);
    }
    const candidates = Array.from(folders).filter(
      (path) => /^templates?$/i.test(path)
    );
    const priority = (path) => candidates.includes(path) ? 0 : 1;
    const dirs = Array.from(folders).sort(
      (a, b) => priority(a) - priority(b) || a.localeCompare(b)
    );
    for (const path of [...dirs, ...files]) {
      const dir = parent(path);
      const rows = children.get(dir) ?? [];
      rows.push(path);
      children.set(dir, rows);
    }
    current = files.includes(plugin.opts.template) ? parent(plugin.opts.template) : folders.has(folder) ? folder : candidates.length === 1 ? candidates[0] : "";
    render();
  });
}
function templateControls(host, p, onChange) {
  host.addClass("df-template-file");
  let revision = 0;
  function save(path) {
    p.legacy.revoke();
    p.opts.template = path;
    p.save();
    onChange?.();
    draw();
  }
  function draw() {
    host.empty();
    const path = p.opts.template;
    revision++;
    host.createDiv({
      text: "\u4EC5\u672C\u673A\u751F\u6548\uFF0C\u624B\u673A\u548C\u7535\u8111\u9700\u5206\u522B\u9009\u62E9\u3002\u5916\u90E8\u6A21\u677F\u4F18\u5148\u4E8E\u680F\u76EE"
    });
    host.createDiv({
      text: "\u4E0B\u6B21\u65B0\u5EFA\u751F\u6548\u3002\u65B0\u65E5\u8BB0\u4F1A\u590D\u5236\u6240\u9009\u6587\u4EF6\u5185\u5BB9\uFF0C\u652F\u6301\u9759\u6001 Markdown \u548C {{date}}\u3002"
    });
    if (path) {
      host.createEl("strong", { text: path.slice(path.lastIndexOf("/") + 1) });
      host.createEl("small", { text: path });
      const warning = host.createDiv({ attr: { role: "alert" } });
      void readTemplate(p, path, day(), true).then((raw) => {
        if (raw === null)
          warning.textContent = "\u65E7\u6A21\u677F\u4E3A\u7A7A\uFF0C\u65B0\u5EFA\u65E5\u8BB0\u65F6\u4EC5\u5199\u5165\u6B63\u6587\u3002";
      }).catch((e) => {
        warning.textContent = e.message;
      });
    }
    const row = host.createDiv({ cls: "df-template-actions" });
    action(row, path ? "\u66F4\u6362" : "\u9009\u62E9\u6A21\u677F", () => {
      revision++;
      pickTemplate(p, save);
    });
    if (path)
      action(row, "\u6E05\u9664", () => {
        revision++;
        confirmClear(p.app, () => save(""));
      });
    const advanced = host.createEl("details");
    advanced.createEl("summary", { text: "\u9AD8\u7EA7 \xB7 \u624B\u52A8\u8F93\u5165\u8DEF\u5F84" });
    const form = advanced.createDiv({ cls: "df-template-actions" });
    const input = form.createEl("input", {
      type: "text",
      value: path,
      attr: { "aria-label": "\u6A21\u677F\u8DEF\u5F84", placeholder: "templates/journal.md" }
    });
    const error = advanced.createDiv({ attr: { role: "alert" } });
    input.oninput = () => {
      revision++;
      error.textContent = "";
    };
    action(form, "\u5E94\u7528", () => {
      const candidate = input.value.trim();
      const request = ++revision;
      void readTemplate(p, candidate).then(
        () => {
          if (request === revision && input.isConnected) save(candidate);
        },
        (e) => {
          if (request === revision) error.textContent = e.message;
        }
      );
    });
  }
  draw();
}

// src/source-preview.ts
var import_obsidian11 = require("obsidian");
function openSourcePreview(plugin, detect, onApply) {
  const { app, opts } = plugin;
  const modal = new import_obsidian11.Modal(app);
  modal.setTitle("\u65E5\u8BB0\u6765\u6E90");
  const panel = modal.contentEl;
  panel.addClass("df");
  panel.addClass("df-source-preview");
  panel.dataset.theme = opts.theme;
  const input = (name, value, placeholder) => panel.createEl("label", { cls: "df-source-field", text: name }).createEl("input", { type: "text", value, attr: { placeholder } });
  const folder = input("\u65E5\u8BB0\u76EE\u5F55", opts.folder, "\u7559\u7A7A\u8868\u793A\u5E93\u6839\u76EE\u5F55");
  const format = input("\u65E5\u671F\u683C\u5F0F", opts.dateFormat, "YYYY/YYYY-MM-DD");
  const templatePath = input(
    "\u6A21\u677F\u6587\u4EF6",
    opts.template,
    "\u7559\u7A7A\u4EC5\u4F7F\u7528\u5DF2\u914D\u7F6E\u7684\u680F\u76EE"
  );
  const actions = panel.createDiv({ cls: "df-source-actions" });
  actions.createEl("button", { text: "\u9009\u62E9\u6A21\u677F" }).onclick = () => pickTemplate(plugin, (path) => {
    templatePath.value = path;
    void preview();
  });
  const read = actions.createEl("button", {
    text: "\u8BFB\u53D6\u5B98\u65B9 Daily Notes \u8BBE\u7F6E"
  });
  const builtin = actions.createEl("button", { text: "\u4F7F\u7528\u5185\u7F6E\u6A21\u677F" });
  const details = panel.createDiv({ cls: "df-source-details" });
  const summary = details.createEl("p", { attr: { role: "status" } });
  const detectionInfo = details.createEl("p");
  const samples = details.createEl("ul");
  const templateInfo = details.createEl("p");
  const apply = panel.createEl("button", { cls: "mod-cta", text: "\u5E94\u7528\u6765\u6E90" });
  let closed = false;
  let revision = 0;
  let selection;
  modal.onClose = () => {
    closed = true;
  };
  const preview = async () => {
    const id = ++revision;
    apply.disabled = true;
    selection = void 0;
    samples.empty();
    templateInfo.textContent = "";
    try {
      const source = new JournalSource(
        folder.value.trim(),
        format.value.trim() || defaultDateFormat
      );
      const matches2 = app.vault.getMarkdownFiles().flatMap((file) => {
        const date = source.key(file.path);
        return date ? [{ date, path: file.path }] : [];
      }).sort((a, b) => a.date.localeCompare(b.date));
      summary.textContent = matches2.length ? `\u5339\u914D ${matches2.length.toLocaleString()} \u7BC7 \xB7 ${matches2[0].date} \u81F3 ${matches2[matches2.length - 1].date}` : "\u6B64\u76EE\u5F55\u548C\u65E5\u671F\u683C\u5F0F\u6682\u672A\u5339\u914D\u5230\u65E5\u8BB0";
      for (const { path: path2 } of matches2.slice(-3).reverse())
        samples.createEl("li", { text: path2 });
      if (!matches2.length)
        samples.createEl("li", {
          text: "\u4ECA\u5929\u7684\u6587\u4EF6\u8DEF\u5F84 \xB7 " + source.path(day())
        });
      let path = templatePath.value.trim();
      templateInfo.textContent = path ? "\u6B63\u5728\u68C0\u67E5\u6A21\u677F\u2026" : opts.sections.length ? "\u6A21\u677F \xB7 \u4F7F\u7528\u5DF2\u914D\u7F6E\u7684\u680F\u76EE" : "\u6A21\u677F \xB7 \u4EC5\u6B63\u6587";
      let status = templateInfo.textContent;
      if (path) {
        if (!/\.md$/i.test(path) && !app.vault.getAbstractFileByPath(path))
          path += ".md";
        try {
          await readTemplate(plugin, path);
        } catch (error) {
          throw Error(
            "\u6A21\u677F\u4E0D\u53EF\u76F4\u63A5\u4F7F\u7528\u3002" + (error instanceof Error ? error.message : String(error))
          );
        }
        status = "\u6A21\u677F \xB7 \u53EF\u76F4\u63A5\u4F7F\u7528 \xB7 " + path;
      }
      if (closed || revision !== id) return;
      templateInfo.textContent = status;
      selection = { source, templatePath: path };
      apply.disabled = false;
    } catch (error) {
      if (closed || revision !== id) return;
      const message = error instanceof Error ? error.message : String(error);
      if (!samples.childElementCount) summary.textContent = message;
      else templateInfo.textContent = message;
    }
  };
  const readSettings = async () => {
    const id = ++revision;
    apply.disabled = true;
    selection = void 0;
    summary.textContent = "\u6B63\u5728\u8BFB\u53D6\u5B98\u65B9 Daily Notes \u8BBE\u7F6E\u2026";
    detectionInfo.textContent = "";
    const options = await officialDailyNotes(app);
    if (closed || revision !== id) return;
    if (options) {
      folder.value = options.folder;
      format.value = options.format;
      templatePath.value = options.template;
    }
    await preview();
    if (!options && !closed && revision === id + 1)
      detectionInfo.textContent = "\u672A\u8BFB\u53D6\u5230\u5B98\u65B9 Daily Notes \u8BBE\u7F6E\uFF0C\u53EF\u624B\u52A8\u586B\u5199\u3002";
  };
  folder.oninput = format.oninput = templatePath.oninput = () => void preview();
  read.onclick = () => void readSettings();
  builtin.onclick = () => {
    templatePath.value = "";
    void preview();
  };
  apply.onclick = () => {
    if (!selection) return;
    const current = selection;
    const commit = () => {
      if (closed || current !== selection) return;
      plugin.applySource(current.source, current.templatePath);
      onApply?.();
      modal.close();
    };
    if (!current.templatePath && opts.template) confirmClear(app, commit);
    else if (current.templatePath) {
      apply.disabled = true;
      void readTemplate(plugin, current.templatePath).then(
        commit,
        (error) => {
          if (current === selection) {
            templateInfo.textContent = error.message;
            selection = void 0;
          }
        }
      );
    } else commit();
  };
  modal.open();
  if (detect) void readSettings();
  else void preview();
  return modal;
}

// src/sync/controller.ts
var import_obsidian13 = require("obsidian");

// src/sync/github.ts
init_model();
var api = "https://api.github.com";
var oauth = "https://github.com/login/";
var segment = encodeURIComponent;
function repoName(value) {
  const name = value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/$/, "").replace(/\.git$/, "");
  if (!/^[a-z\d-]+\/[a-z\d_.-]+$/i.test(name) || /\/\.{1,2}$/.test(name))
    throw Error("\u8BF7\u8F93\u5165 owner/repo \u6216 GitHub \u4ED3\u5E93\u5730\u5740");
  return name;
}
function branchName(branch) {
  if (!branch || branch.startsWith("-") || branch.endsWith(".") || branch.includes("..") || branch.includes("@{") || /[\s~^:?*[\\]/.test(branch) || branch.split("/").some((s) => !s || s.startsWith(".") || s.endsWith(".lock")))
    throw Error("\u8BF7\u68C0\u67E5\u5206\u652F\u540D\u79F0");
  return branch.split("/").map(segment).join("/");
}
function base64(bytes) {
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 24576)
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  return chunks.join("");
}
function transferSeconds(base, size = 0) {
  return Math.max(base, Math.min(180, 30 + Math.ceil(size / 131072)));
}
var GitHub = class {
  constructor(c, send, secrets, check, retry) {
    this.c = c;
    this.send = send;
    this.secrets = secrets;
    this.check = check;
    this.retry = retry;
    this.sizes = /* @__PURE__ */ new Map();
    this.tree = "";
    this.head = "";
    this.modes = /* @__PURE__ */ new Map();
  }
  size(id) {
    return this.sizes.get(id);
  }
  async request(url, method, body, token, raw = false, seconds = this.c.timeout) {
    this.check();
    const headers = {
      Accept: raw ? "application/vnd.github.raw+json" : "application/json"
    };
    if (token) headers.Authorization = "Bearer " + token;
    let timer;
    try {
      const response = await Promise.race([
        this.send({
          url,
          method,
          headers,
          body: body === void 0 ? void 0 : JSON.stringify(body),
          contentType: "application/json",
          throw: false
        }),
        new Promise((_, reject) => {
          timer = window.setTimeout(
            () => reject(new Timeout()),
            seconds * 1e3
          );
        })
      ]);
      this.check();
      const { status } = response;
      const h = Object.fromEntries(
        Object.entries(response.headers).map(([key, value]) => [
          key.toLowerCase(),
          value
        ])
      );
      if (status === 401) throw new AuthError("GitHub \u6388\u6743\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u8FDE\u63A5");
      if (status === 429 || status === 403 && (h["retry-after"] || h["x-ratelimit-remaining"] === "0"))
        throw new RetryAfter(
          h["retry-after"] ? Date.now() + Number(h["retry-after"]) * 1e3 : Number(h["x-ratelimit-reset"]) * 1e3 || Date.now() + 6e4
        );
      if (status < 200 || status >= 300) throw new HttpError(status);
      return raw ? new Uint8Array(response.arrayBuffer) : JSON.parse(response.text);
    } finally {
      window.clearTimeout(timer);
    }
  }
  async exchange(fields2) {
    const data = await this.request(
      oauth + "oauth/access_token",
      "POST",
      { client_id: this.c.client, ...fields2 }
    );
    if (data.access_token)
      this.secrets.write({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires: data.expires_in ? Date.now() + data.expires_in * 1e3 : void 0
      });
    return data;
  }
  async authorize(show) {
    const code = await this.request(oauth + "device/code", "POST", { client_id: this.c.client });
    if (!code.device_code) throw Error("\u8BF7\u786E\u8BA4 GitHub App \u5DF2\u542F\u7528\u8BBE\u5907\u6388\u6743");
    show(code.user_code);
    const end = Date.now() + code.expires_in * 1e3;
    let interval = code.interval || 5;
    while (Date.now() < end) {
      await new Promise((r) => window.setTimeout(r, interval * 1e3));
      const result = await this.exchange({
        device_code: code.device_code,
        grant_type: "urn:ietf:params:oauth:grant-type:device_code"
      });
      if (result.access_token) return;
      if (result.error === "slow_down") interval += 5;
      else if (result.error !== "authorization_pending")
        throw new AuthError("\u6388\u6743\u5DF2\u53D6\u6D88\u6216\u8FC7\u671F\uFF0C\u8BF7\u91CD\u8BD5");
    }
    throw new AuthError("\u8BBE\u5907\u7801\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u8BD5");
  }
  async token() {
    const t = this.secrets.read();
    if (!t?.access_token) throw new AuthError("\u8BF7\u8FDE\u63A5 GitHub");
    if (!t.expires || t.expires > Date.now() + 6e4) return t.access_token;
    if (!t.refresh_token) throw new AuthError("\u8BF7\u66F4\u65B0\u4EE4\u724C");
    this.refreshing ?? (this.refreshing = this.exchange({
      grant_type: "refresh_token",
      refresh_token: t.refresh_token
    }).then((v) => {
      if (!v.access_token) throw new AuthError("\u8BF7\u91CD\u65B0\u6388\u6743 GitHub");
      return v.access_token;
    }).finally(() => {
      this.refreshing = void 0;
    }));
    return this.refreshing;
  }
  async get(path, method = "GET", body, raw = false, seconds = this.c.timeout) {
    const token = await this.token();
    return this.request(
      api + (path.startsWith("/user") ? "" : "/repos/" + repoName(this.c.repo)) + path,
      method,
      body,
      token,
      raw,
      seconds
    );
  }
  async repositories() {
    const repos = [];
    if (this.c.client) {
      const { installations } = await this.get("/user/installations?per_page=100");
      for (const { id } of installations) {
        for (let page = 1; ; page++) {
          const data = await this.get(
            "/user/installations/" + id + "/repositories?per_page=100&page=" + page
          );
          repos.push(...data.repositories);
          if (data.repositories.length < 100) break;
        }
      }
    } else {
      for (let page = 1; ; page++) {
        const batch = await this.get(
          "/user/repos?per_page=100&page=" + page
        );
        repos.push(...batch);
        if (batch.length < 100) break;
      }
    }
    return repos;
  }
  async branches() {
    const names = [];
    for (let page = 1; ; page++) {
      const batch = await this.get(
        "/branches?per_page=100&page=" + page
      );
      for (const branch of batch) names.push(branch.name);
      if (batch.length < 100) return names;
    }
  }
  async verify() {
    var _a;
    const info = await this.get("");
    if (info.full_name.toLowerCase() !== this.c.repo.toLowerCase() || info.permissions?.push === false)
      throw Error("\u8BF7\u786E\u8BA4\u4ED3\u5E93\u5730\u5740\u53CA\u5199\u5165\u6743\u9650");
    (_a = this.c).branch || (_a.branch = info.default_branch);
    branchName(this.c.branch);
    return info;
  }
  ref() {
    return "heads/" + branchName(this.c.branch);
  }
  async latest() {
    try {
      return (await this.get("/git/ref/" + this.ref())).object.sha;
    } catch (e) {
      if (!(e instanceof HttpError) || ![404, 409].includes(e.status)) throw e;
      const info = await this.verify();
      if (this.c.branch !== info.default_branch || (await this.get("/branches?per_page=1")).length)
        throw Error("\u5206\u652F\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9");
      return "";
    }
  }
  async snapshot(previous) {
    const head = this.head = await this.latest();
    if (previous === head) return;
    const files = /* @__PURE__ */ new Map();
    const links = /* @__PURE__ */ new Set();
    if (!head) return { head, files };
    this.tree = (await this.get("/git/commits/" + head)).tree.sha;
    const visit = async (sha, prefix, recursive) => {
      const data = await this.get("/git/trees/" + sha + (recursive ? "?recursive=1" : ""));
      if (data.truncated) {
        if (!recursive) throw Error("\u65E0\u6CD5\u53D6\u5F97\u5B8C\u6574\u76EE\u5F55\uFF0C\u5DF2\u505C\u6B62\u540C\u6B65");
        return visit(sha, prefix, false);
      }
      for (const item of data.tree) {
        const path = prefix + item.path;
        if (item.type === "tree") {
          if (!recursive) await visit(item.sha, path + "/", false);
          continue;
        }
        if (item.mode === "120000") {
          links.add(path);
          continue;
        }
        if (!["100644", "100755"].includes(item.mode))
          throw Error("\u4E0D\u652F\u6301\u7684\u6587\u4EF6\u7C7B\u578B\u6216\u5B50\u6A21\u5757\uFF1A" + path);
        files.set(path, item.sha);
        if (item.size !== void 0) this.sizes.set(item.sha, item.size);
        this.modes.set(path, item.mode);
      }
    };
    await visit(this.tree, "", true);
    return { head, files, links };
  }
  async read(id, path = "\u6587\u4EF6") {
    const size = this.size(id);
    const seconds = transferSeconds(this.c.timeout, size);
    const delays = [1e3, 3e3, 12e3, 3e4];
    for (let attempt = 0; ; attempt++) {
      this.check();
      try {
        return await this.get(
          "/git/blobs/" + segment(id),
          "GET",
          void 0,
          true,
          seconds
        );
      } catch (error) {
        this.check();
        const reason = error instanceof Timeout ? "\u8D85\u65F6" : error instanceof HttpError ? error.status === 408 || error.status >= 500 ? "HTTP " + error.status : void 0 : error instanceof Error ? error.message.match(
          /net::ERR_(?:CONNECTION_RESET|CONNECTION_CLOSED|TIMED_OUT|NETWORK_CHANGED|CONNECTION_TIMED_OUT|INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|HTTP2_PROTOCOL_ERROR|PROXY_CONNECTION_FAILED|TUNNEL_CONNECTION_FAILED)|ECONNRESET|ETIMEDOUT/
        )?.[0] : void 0;
        if (!reason) throw error;
        const detail = " \xB7 " + reason + " \xB7 " + path + (size === void 0 ? "" : " \xB7 " + Math.ceil(size / 1024) + " KB") + " \xB7 " + seconds + " \u79D2";
        if (attempt === delays.length) {
          if (error instanceof Timeout) throw new Timeout(detail);
          throw Error("\u4E0B\u8F7D\u5931\u8D25\uFF0C\u5DF2\u91CD\u8BD5\u56DB\u6B21" + detail);
        }
        this.retry?.(
          "\u4E0B\u8F7D\u91CD\u8BD5 " + (attempt + 1) + "/" + delays.length + detail
        );
        await new Promise(
          (resolve) => window.setTimeout(
            resolve,
            delays[attempt] + Math.floor(Math.random() * 1e3)
          )
        );
      }
    }
  }
  async publish(head, changes, load, message) {
    if (head && !this.tree) await this.snapshot();
    if (this.head !== head || await this.latest() !== head)
      throw Error("\u8FDC\u7AEF\u6709\u66F4\u65B0\uFF0C\u8BF7\u91CD\u65B0\u540C\u6B65");
    if (!head) {
      const first = [...changes].find(([, id]) => id);
      if (!first) throw Error("\u7A7A\u4ED3\u5E93\u6CA1\u6709\u53EF\u63D0\u4EA4\u5185\u5BB9");
      const path = first[0];
      const init = await this.get(
        "/contents/" + path.split("/").map(segment).join("/"),
        "PUT",
        { message, content: base64(await load(path)) }
      );
      head = init.commit.sha;
      if (changes.size === 1) return head;
      this.tree = (await this.get("/git/commits/" + head)).tree.sha;
    }
    const tree = [];
    for (const [path, id] of changes) {
      if (id) {
        const bytes = await load(path);
        const blob = await this.get(
          "/git/blobs",
          "POST",
          {
            encoding: "base64",
            content: base64(bytes)
          },
          false,
          transferSeconds(this.c.timeout, bytes.length)
        );
        if (blob.sha !== id) throw Error("\u4E0A\u4F20\u5185\u5BB9\u6821\u9A8C\u5931\u8D25");
      }
      tree.push({
        path,
        mode: this.modes.get(path) ?? "100644",
        type: "blob",
        sha: id
      });
    }
    const next = await this.get("/git/trees", "POST", {
      base_tree: this.tree,
      tree
    });
    const commit = await this.get("/git/commits", "POST", {
      message,
      tree: next.sha,
      parents: [head]
    });
    await this.get("/git/refs/" + this.ref(), "PATCH", {
      sha: commit.sha,
      force: false
    });
    return commit.sha;
  }
};
var HttpError = class extends Error {
  constructor(status) {
    super("GitHub \u8BF7\u6C42\u5931\u8D25\uFF08" + status + "\uFF09\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u3001\u5206\u652F\u548C\u4ED3\u5E93\u6743\u9650");
    this.status = status;
  }
};

// src/sync/local.ts
init_model();
var DeviceStore = class {
  constructor(id) {
    this.db = new Promise((resolve, reject) => {
      const request = indexedDB.open("daily-folio-sync-" + id, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("state");
        request.result.createObjectStore("backup");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? Error("\u672C\u673A\u540C\u6B65\u5B58\u50A8\u4E0D\u53EF\u7528"));
    });
  }
  async load() {
    const db = await this.db;
    return new Promise((resolve, reject) => {
      const r = db.transaction("state").objectStore("state").get("current");
      r.onsuccess = () => resolve(r.result ?? emptyState());
      r.onerror = () => reject(r.error ?? Error("\u8BFB\u53D6\u540C\u6B65\u8BB0\u5F55\u5931\u8D25"));
    });
  }
  async put(store, key, value) {
    const db = await this.db;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? Error("\u672C\u673A\u7A7A\u95F4\u4E0D\u8DB3\uFF0C\u5DF2\u6682\u505C"));
      tx.objectStore(store).put(value, key);
    });
  }
  save(state) {
    return this.put("state", "current", state);
  }
  async backup(path, bytes) {
    await this.put("backup", path + "@" + await blobId(bytes), bytes);
  }
  async close() {
    (await this.db).close();
  }
};
function readVault(app, check, safe) {
  const v = app.vault, adapter = v.adapter;
  const ensure = async (path) => {
    check();
    validPath(path);
    if (protectedPath(path)) throw Error("\u53D7\u4FDD\u62A4\u8DEF\u5F84");
    await safe(path);
  };
  const read = async (path) => {
    await ensure(path);
    if (!await adapter.exists(path)) return null;
    return new Uint8Array(await adapter.readBinary(path));
  };
  return {
    async list(links) {
      const skip = (p) => links.has(p) || paddedPath(p) || protectedPath(p);
      const result = /* @__PURE__ */ new Map();
      const folders = [""];
      const visited = /* @__PURE__ */ new Set();
      while (folders.length) {
        const dir = folders.pop();
        if (visited.has(dir)) continue;
        visited.add(dir);
        if (dir) await ensure(dir);
        const list = await adapter.list(dir);
        for (const d of list.folders) if (!skip(d)) folders.push(d);
        if (!dir && await adapter.exists(v.configDir))
          folders.push(v.configDir);
        const ignore2 = (dir ? dir + "/" : "") + ".gitignore";
        if (!skip(ignore2) && !list.files.includes(ignore2) && await adapter.exists(ignore2))
          list.files.push(ignore2);
        for (const path of list.files) {
          if (skip(path)) continue;
          await ensure(path);
          const stat = await adapter.stat(path);
          if (!stat || stat.type !== "file")
            throw Error("\u76EE\u5F55\u626B\u63CF\u671F\u95F4\u6587\u4EF6\u53D8\u5316\uFF0C\u8BF7\u91CD\u8BD5");
          result.set(path, stat.mtime + ":" + stat.size);
        }
      }
      return result;
    },
    read
  };
}
function localVault(app, store, check, safe) {
  const v = app.vault, adapter = v.adapter;
  const { read, list } = readVault(app, check, safe);
  return {
    read,
    list,
    backup: (p, b) => store.backup(p, b),
    async replace(path, expected, next) {
      const old = await read(path);
      if ((old ? await blobId(old) : null) !== expected)
        throw Error("\u672C\u5730\u6587\u4EF6\u5DF2\u53D8\u5316\uFF0C\u4FDD\u7559\u672C\u673A\u7248\u672C");
      for (const leaf of app.workspace.getLeavesOfType("markdown")) {
        const view = leaf.view;
        if ("file" in view && view.file?.path === path && "editor" in view && old) {
          const editor = view.editor;
          if (editor.getValue() !== decode(old).replaceAll("\r\n", "\n"))
            throw Error("\u539F\u6587\u4ECD\u5728\u7F16\u8F91\uFF0C\u7A0D\u540E\u91CD\u8BD5");
        }
      }
      check();
      const file = v.getFileByPath(path);
      if (!next) {
        if (file) await app.fileManager.trashFile(file);
        else if (old) await adapter.remove(path);
        return;
      }
      if (!old) {
        let parent = "";
        for (const part of path.split("/").slice(0, -1)) {
          parent = parent ? parent + "/" + part : part;
          if (!await adapter.exists(parent)) await adapter.mkdir(parent);
        }
        check();
        await v.createBinary(path, next.buffer);
      } else if (file && path.toLowerCase().endsWith(".md")) {
        const before = decode(old);
        await v.process(file, (text) => {
          check();
          if (text !== before) throw Error("\u672C\u5730\u539F\u6587\u5DF2\u53D8\u5316");
          return decode(next);
        });
      } else if (file) await v.modifyBinary(file, next.buffer);
      else await adapter.writeBinary(path, next.buffer);
    }
  };
}

// src/sync/controller.ts
init_model();

// src/sync/policy.ts
function wifiAllowed(mobile, cellular, type) {
  return !mobile || cellular || type === "wifi" || type === "ethernet";
}
var Policy = class {
  constructor() {
    this.manual = false;
    this.failures = 0;
    this.retryAt = 0;
    this.auth = false;
  }
  get offline() {
    return this.manual || this.failures >= 2;
  }
  allow(trigger, now = Date.now()) {
    if (this.auth || now < this.retryAt) return false;
    if (trigger === "manual") return true;
    if (this.manual) return false;
    return this.failures < 2 || trigger === "online" || trigger === "start";
  }
  success() {
    this.failures = 0;
    this.retryAt = 0;
  }
  timeout() {
    this.failures++;
  }
};

// node_modules/node-diff3/dist/diff3.mjs
function LCS(buffer1, buffer2) {
  let equivalenceClasses = /* @__PURE__ */ Object.create(null);
  for (let j = 0; j < buffer2.length; j++) {
    const item = buffer2[j];
    if (equivalenceClasses[item]) {
      equivalenceClasses[item].push(j);
    } else {
      equivalenceClasses[item] = [j];
    }
  }
  const NULLRESULT = { buffer1index: -1, buffer2index: -1, chain: null };
  let candidates = [NULLRESULT];
  for (let i = 0; i < buffer1.length; i++) {
    const item = buffer1[i];
    const buffer2indices = equivalenceClasses[item] || [];
    let r = 0;
    let c = candidates[0];
    for (const j of buffer2indices) {
      let s;
      for (s = r; s < candidates.length; s++) {
        if (candidates[s].buffer2index < j && (s === candidates.length - 1 || candidates[s + 1].buffer2index > j)) {
          break;
        }
      }
      if (s < candidates.length) {
        const newCandidate = { buffer1index: i, buffer2index: j, chain: candidates[s] };
        if (r === candidates.length) {
          candidates.push(c);
        } else {
          candidates[r] = c;
        }
        r = s + 1;
        c = newCandidate;
        if (r === candidates.length) {
          break;
        }
      }
    }
    candidates[r] = c;
  }
  return candidates[candidates.length - 1];
}
function diffIndices(buffer1, buffer2) {
  const lcs = LCS(buffer1, buffer2);
  let result = [];
  let tail1 = buffer1.length;
  let tail2 = buffer2.length;
  for (let candidate = lcs; candidate !== null; candidate = candidate.chain) {
    const mismatchLength1 = tail1 - candidate.buffer1index - 1;
    const mismatchLength2 = tail2 - candidate.buffer2index - 1;
    tail1 = candidate.buffer1index;
    tail2 = candidate.buffer2index;
    if (mismatchLength1 || mismatchLength2) {
      result.push({
        buffer1: [tail1 + 1, mismatchLength1],
        buffer1Content: buffer1.slice(tail1 + 1, tail1 + 1 + mismatchLength1),
        buffer2: [tail2 + 1, mismatchLength2],
        buffer2Content: buffer2.slice(tail2 + 1, tail2 + 1 + mismatchLength2)
      });
    }
  }
  result.reverse();
  return result;
}
function diff3MergeRegions(a, o, b) {
  let hunks = [];
  function addHunk(h, ab) {
    hunks.push({
      ab,
      oStart: h.buffer1[0],
      oLength: h.buffer1[1],
      abStart: h.buffer2[0],
      abLength: h.buffer2[1]
    });
  }
  diffIndices(o, a).forEach((item) => addHunk(item, "a"));
  diffIndices(o, b).forEach((item) => addHunk(item, "b"));
  hunks.sort((x, y) => x.oStart - y.oStart);
  let results = [];
  let currOffset = 0;
  function advanceTo(endOffset) {
    if (endOffset > currOffset) {
      results.push({
        stable: true,
        buffer: "o",
        bufferStart: currOffset,
        bufferLength: endOffset - currOffset,
        bufferContent: o.slice(currOffset, endOffset)
      });
      currOffset = endOffset;
    }
  }
  while (hunks.length) {
    let hunk = hunks.shift();
    let regionStart = hunk.oStart;
    let regionEnd = hunk.oStart + hunk.oLength;
    let regionHunks = [hunk];
    advanceTo(regionStart);
    while (hunks.length) {
      const nextHunk = hunks[0];
      const nextHunkStart = nextHunk.oStart;
      if (nextHunkStart > regionEnd)
        break;
      regionEnd = Math.max(regionEnd, nextHunkStart + nextHunk.oLength);
      regionHunks.push(hunks.shift());
    }
    if (regionHunks.length === 1) {
      if (hunk.abLength > 0) {
        const buffer = hunk.ab === "a" ? a : b;
        results.push({
          stable: true,
          buffer: hunk.ab,
          bufferStart: hunk.abStart,
          bufferLength: hunk.abLength,
          bufferContent: buffer.slice(hunk.abStart, hunk.abStart + hunk.abLength)
        });
      }
    } else {
      let bounds = {
        a: [a.length, -1, o.length, -1],
        b: [b.length, -1, o.length, -1]
      };
      while (regionHunks.length) {
        hunk = regionHunks.shift();
        const oStart = hunk.oStart;
        const oEnd = oStart + hunk.oLength;
        const abStart = hunk.abStart;
        const abEnd = abStart + hunk.abLength;
        let b2 = bounds[hunk.ab];
        b2[0] = Math.min(abStart, b2[0]);
        b2[1] = Math.max(abEnd, b2[1]);
        b2[2] = Math.min(oStart, b2[2]);
        b2[3] = Math.max(oEnd, b2[3]);
      }
      const aStart = bounds.a[0] + (regionStart - bounds.a[2]);
      const aEnd = bounds.a[1] + (regionEnd - bounds.a[3]);
      const bStart = bounds.b[0] + (regionStart - bounds.b[2]);
      const bEnd = bounds.b[1] + (regionEnd - bounds.b[3]);
      let result = {
        stable: false,
        aStart,
        aLength: aEnd - aStart,
        aContent: a.slice(aStart, aEnd),
        oStart: regionStart,
        oLength: regionEnd - regionStart,
        oContent: o.slice(regionStart, regionEnd),
        bStart,
        bLength: bEnd - bStart,
        bContent: b.slice(bStart, bEnd)
      };
      results.push(result);
    }
    currOffset = regionEnd;
  }
  advanceTo(o.length);
  return results;
}
function diff3Merge(a, o, b, options) {
  let defaults4 = {
    excludeFalseConflicts: true,
    stringSeparator: /\s+/
  };
  options = Object.assign(defaults4, options);
  if (typeof a === "string")
    a = a.split(options.stringSeparator);
  if (typeof o === "string")
    o = o.split(options.stringSeparator);
  if (typeof b === "string")
    b = b.split(options.stringSeparator);
  let results = [];
  const regions = diff3MergeRegions(a, o, b);
  let okBuffer = [];
  function flushOk() {
    if (okBuffer.length) {
      results.push({ ok: okBuffer });
    }
    okBuffer = [];
  }
  function isFalseConflict(a2, b2) {
    if (a2.length !== b2.length)
      return false;
    for (let i = 0; i < a2.length; i++) {
      if (a2[i] !== b2[i])
        return false;
    }
    return true;
  }
  regions.forEach((region) => {
    if (region.stable) {
      okBuffer.push(...region.bufferContent);
    } else {
      if (options.excludeFalseConflicts && isFalseConflict(region.aContent, region.bContent)) {
        okBuffer.push(...region.aContent);
      } else {
        flushOk();
        results.push({
          conflict: {
            a: region.aContent,
            aIndex: region.aStart,
            o: region.oContent,
            oIndex: region.oStart,
            b: region.bContent,
            bIndex: region.bStart
          }
        });
      }
    }
  });
  flushOk();
  return results;
}

// src/sync/merge.ts
function appended(base, a, b) {
  if (a === b) return a;
  if (a === base) return b;
  if (b === base) return a;
  const stem = base.replace(/\n+$/, "");
  if (!a.startsWith(stem + "\n") || !b.startsWith(stem + "\n")) return;
  if (!a.slice(stem.length).trim() || !b.slice(stem.length).trim()) return;
  return a.replace(/\n+$/, "") + b.slice(stem.length);
}
function sections(text) {
  if (/^[ \t]*(?:`{3}|~{3})/m.test(text)) return;
  const parts = text.split(/^(## .+)$\n?/m);
  const heads = parts.filter((_, i) => i % 2);
  if (!heads.length || heads.length !== new Set(heads).size) return;
  return { parts, heads };
}
function journal(base, a, b) {
  const x = sections(a), y = sections(b), z = base === void 0 ? void 0 : sections(base);
  if (!x || !y || base !== void 0 && !z || x.parts[0] !== y.parts[0] || JSON.stringify(x.heads) !== JSON.stringify(y.heads) || z && JSON.stringify(x.heads) !== JSON.stringify(z.heads))
    return;
  let result = x.parts[0];
  for (let i = 1; i < x.parts.length; i += 2) {
    const left = x.parts[i + 1], right = y.parts[i + 1];
    const body = z ? appended(z.parts[i + 1], left, right) : left === right ? left : !left.trim() ? right : !right.trim() ? left : void 0;
    if (body === void 0) return;
    result += x.parts[i] + "\n" + body;
  }
  return result;
}
function mergeText(original, local, remote, branch, daily) {
  const nl = local.includes("\r\n") ? "\r\n" : "\n";
  const normalize2 = (s) => s.replace(/\r\n/g, "\n");
  const a = normalize2(local), b = normalize2(remote), base = original === void 0 ? void 0 : normalize2(original);
  const fast = (daily ? journal(base, a, b) : void 0) ?? (base === void 0 ? void 0 : appended(base, a, b));
  if (fast !== void 0)
    return { text: fast.replaceAll("\n", nl), conflict: false };
  let conflict = false;
  const lines = [];
  for (const part of diff3Merge(
    a.split("\n"),
    base?.split("\n") ?? [],
    b.split("\n")
  )) {
    if (part.ok) lines.push(...part.ok);
    if (part.conflict) {
      conflict = true;
      lines.push(
        "<<<<<<< HEAD",
        ...part.conflict.a,
        "=======",
        ...part.conflict.b,
        ">>>>>>> origin/" + branch
      );
    }
  }
  return { text: lines.join(nl), conflict };
}
var hasMarkers = (s) => /^(?:<<<<<<< HEAD|=======|>>>>>>> origin\/.*)\r?$/m.test(s);
function splitConflict(text) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let start = -1, divider = -1;
  for (const [i, line] of lines.entries()) {
    if (line === "<<<<<<< HEAD") {
      if (start !== -1) return;
      start = i;
    } else if (line === "=======" && start !== -1) {
      if (divider !== -1) return;
      divider = i;
    } else if (line.startsWith(">>>>>>> origin/")) {
      if (divider === -1) return;
      blocks.push({
        start,
        end: i,
        local: lines.slice(start + 1, divider),
        remote: lines.slice(divider + 1, i)
      });
      start = divider = -1;
    }
  }
  if (start !== -1 || !blocks.length) return;
  return {
    blocks,
    compose(choices) {
      let offset = 0;
      const out = [];
      for (const [i, b] of blocks.entries()) {
        const choice = choices[i];
        if (!choice) throw Error("\u8FD8\u6709\u672A\u9009\u62E9\u7684\u51B2\u7A81\u6BB5\u843D");
        out.push(...lines.slice(offset, b.start));
        if (choice !== "remote") out.push(...b.local);
        if (choice !== "local") out.push(...b.remote);
        offset = b.end + 1;
      }
      return out.concat(lines.slice(offset)).join("\n");
    }
  };
}

// src/sync/run.ts
init_model();
function checkNames(paths) {
  const names = /* @__PURE__ */ new Map();
  for (const p of paths) {
    validPath(p);
    const key = p.normalize("NFC").toLowerCase();
    if (names.has(key)) throw Error("\u6587\u4EF6\u540D\u5927\u5C0F\u5199\u6216\u7F16\u7801\u51B2\u7A81\uFF1A" + p);
    names.set(key, p);
  }
  for (const key of names.keys()) {
    let i = key.indexOf("/");
    while (i > 0) {
      if (names.has(key.slice(0, i))) throw Error("\u6587\u4EF6\u4E0E\u76EE\u5F55\u540C\u540D\uFF1A" + key);
      i = key.indexOf("/", i + 1);
    }
  }
}
function sibling(path, taken) {
  const dot = path.lastIndexOf(".");
  const i = dot > path.lastIndexOf("/") + 1 ? dot : path.length;
  for (let n = 1; ; n++) {
    const name = path.slice(0, i) + " (remote" + (n === 1 ? "" : " " + n) + ")" + path.slice(i);
    if (!taken.has(name.normalize("NFC").toLowerCase())) return name;
  }
}
function matches(a, b) {
  if (a.head !== b.head || a.here.size !== b.here.size) return false;
  for (const [p, id] of a.here) if (b.here.get(p) !== id) return false;
  return Object.keys(a.report).every((category) => {
    const left = [...a.report[category]].sort();
    const right = [...b.report[category]].sort();
    return left.length === right.length && left.every((path, i) => path === right[i]);
  });
}
async function scan2(run) {
  const { local, remote, state, check } = run;
  const first = !state.initialized;
  check();
  const snap = await remote.snapshot(
    state.conflicts.size ? void 0 : state.head
  );
  if (!snap && run.quick && !first && !state.conflicts.size && state.head !== void 0) {
    return;
  }
  const head = snap?.head ?? state.head ?? "";
  const upstream = snap?.files ?? new Map(state.base);
  const links = (snap ? snap.links : state.links) ?? /* @__PURE__ */ new Set();
  const skipped = (p) => links.has(p) || paddedPath(p);
  const stamps = await local.list(links);
  const mark = (p, id) => {
    if (id) state.base.set(p, id);
    else state.base.delete(p);
  };
  if (state.sent) {
    for (const [p, id] of state.sent)
      if ((upstream.get(p) ?? null) === id) mark(p, id);
    state.sent = void 0;
  }
  if (state.writing && !skipped(state.writing.path)) {
    const { path, after, remote: source, markers } = state.writing;
    const bytes = await local.read(path);
    if (bytes && await blobId(bytes) === after) {
      if (!markers) mark(path, source);
    } else if (markers && bytes && !hasMarkers(decode(bytes)) && await blobId(bytes) === state.conflicts.get(path)?.local) {
      state.conflicts.delete(path);
    }
    state.stamps.delete(path);
    state.writing = void 0;
  }
  for (const p of state.base.keys())
    if (!stamps.has(p) && !skipped(p) && !protectedPath(p)) {
      if (await local.read(p))
        throw Error("\u76EE\u5F55\u672A\u5217\u51FA\u5DF2\u5B58\u5728\u7684\u6587\u4EF6\uFF0C\u5DF2\u505C\u6B62\u5220\u9664\uFF1A" + p);
    }
  const all = [
    .../* @__PURE__ */ new Set([
      ...links,
      ...stamps.keys(),
      ...upstream.keys(),
      ...state.base.keys(),
      ...state.conflicts.keys()
    ])
  ];
  checkNames(all.filter((p) => !paddedPath(p)));
  const taken = new Set(all.map((p) => p.normalize("NFC").toLowerCase()));
  const rules = /* @__PURE__ */ new Map();
  for (const p of stamps.keys())
    if (/(^|\/)\.gitignore$/.test(p) && !skipped(p) && !protectedPath(p)) {
      const bytes = await local.read(p);
      if (bytes) rules.set(p.slice(0, -10), decode(bytes));
    }
  for (const [p, id] of upstream) {
    if (!/(^|\/)\.gitignore$/.test(p) || skipped(p) || protectedPath(p) || stamps.has(p) || state.base.has(p))
      continue;
    const data = await remote.read(id, p);
    if (await blobId(data) !== id) throw Error("\u5FFD\u7565\u89C4\u5219\u6821\u9A8C\u5931\u8D25");
    rules.set(p.slice(0, -10), decode(data));
  }
  const excluded = exclusions(run.rules, rules);
  const report = {
    equal: [],
    local: [],
    remote: [],
    both: [],
    excluded: [],
    removed: []
  };
  const here = /* @__PURE__ */ new Map();
  const paths = [];
  const initial = /* @__PURE__ */ new Map();
  for (const [index, p] of all.entries()) {
    if (index % 100 === 0) run.checking?.(index, all.length);
    check();
    const r = upstream.get(p);
    let base = state.base.get(p);
    if (skipped(p) || excluded(p, !!r || !!base)) {
      report.excluded.push(p);
      continue;
    }
    const stamp2 = stamps.get(p);
    let l;
    if (stamp2 !== void 0) {
      const cached = state.stamps.get(p);
      if (stamp2 && cached?.[0] === stamp2) l = cached[1];
      else {
        const data = await local.read(p);
        if (!data) throw Error("\u626B\u63CF\u671F\u95F4\u6587\u4EF6\u53D8\u5316\uFF0C\u8BF7\u91CD\u8BD5");
        l = await blobId(data);
        state.stamps.set(p, [stamp2, l]);
      }
      here.set(p, l);
    } else state.stamps.delete(p);
    if (l === r && !state.conflicts.has(p)) {
      report.equal.push(p);
      continue;
    }
    if (first && l && r && !base && snap?.checkout) {
      base = snap.checkout.get(p);
      if (base) initial.set(p, base);
    }
    paths.push(p);
    if (l === base) report.remote.push(p);
    else if (r === base) report.local.push(p);
    else report.both.push(p);
    if (base && (!l || !r)) report.removed.push(p);
  }
  check();
  return {
    head,
    here,
    report,
    first,
    initial,
    links,
    paths,
    upstream,
    taken,
    mark
  };
}
async function synchronize(run) {
  const { local, remote, state, check, save } = run;
  let plan = await scan2(run);
  if (!plan) {
    run.progress(0, 0, 0, 0);
    return { uploaded: 0, changed: 0, conflicts: 0 };
  }
  let choice = "merge";
  if (run.reviewPending || plan.first || plan.report.removed.length > 10 || plan.paths.length > 100) {
    let changed = false;
    for (; ; ) {
      const strategy = await run.confirm(
        plan.report,
        plan.first,
        plan,
        changed
      );
      choice = plan.first ? strategy : "merge";
      check();
      state.stamps.clear();
      const next = await scan2({ ...run, quick: false });
      check();
      if (!next) throw Error("\u65E0\u6CD5\u91CD\u65B0\u6838\u5BF9\u540C\u6B65\u8303\u56F4");
      const same = matches(plan, next);
      plan = next;
      if (same) break;
      changed = true;
    }
    run.approved?.();
  }
  const { head, here, report, initial, links, paths, upstream, taken, mark } = plan;
  check();
  for (const [p, id] of initial) state.base.set(p, id);
  state.links = links;
  state.initialized = true;
  for (const p of report.equal) {
    const id = here.get(p);
    if (id) state.base.set(p, id);
    else state.base.delete(p);
  }
  for (const p of report.excluded) state.base.delete(p);
  state.head = void 0;
  const outgoing = /* @__PURE__ */ new Map();
  function dependsOnConflict(bytes) {
    if (!state.conflicts.size) return false;
    const text = decode(bytes);
    for (const [path, c] of state.conflicts) {
      if (c.kind !== "both") continue;
      const name = path.split("/").pop();
      if (text.includes(name) || text.includes(encodeURIComponent(name)))
        return true;
    }
    return false;
  }
  const at = async (p, expected) => {
    const content = await local.read(p);
    if ((content ? await blobId(content) : null) !== expected)
      throw Error("\u540C\u6B65\u671F\u95F4\u7B14\u8BB0\u6709\u53D8\u5316\uFF0C\u5C06\u91CD\u65B0\u6BD4\u8F83");
    return content;
  };
  const put = async (p, old, bytes) => {
    check();
    if (old && (choice === "remote" || state.conflicts.has(p))) {
      const current = await at(p, old);
      if (current) await local.backup(p, current);
    }
    check();
    await local.replace(p, old, bytes);
    state.stamps.delete(p);
  };
  const download = async (id, p) => {
    check();
    const data = await remote.read(id, p);
    if (await blobId(data) !== id) throw Error("\u4E0B\u8F7D\u6587\u4EF6\u6821\u9A8C\u5931\u8D25");
    return data;
  };
  let done = 0;
  const progress = (count, path) => run.progress(
    count,
    paths.length,
    report.local.length,
    report.remote.length,
    path,
    report.equal.length
  );
  progress(0);
  try {
    paths.sort((a, b) => Number(/\.md$/i.test(a)) - Number(/\.md$/i.test(b)));
    const awaitingCopy = new Set(
      [...state.conflicts.values()].map((c) => c.copy)
    );
    let deferred = false;
    const pending = /* @__PURE__ */ new Map();
    const get = async (id, path) => {
      const task = pending.get(path);
      if (!task || upstream.get(path) !== id) return download(id, path);
      pending.delete(path);
      const result = await task;
      if ("error" in result) throw result.error;
      return result.data;
    };
    for (const [index, p] of paths.entries()) {
      check();
      if (remote.size && !state.conflicts.size && choice === "merge") {
        for (const path of paths.slice(index, index + 4)) {
          const id = upstream.get(path);
          if (!id || here.get(path) !== state.base.get(path) || (remote.size(id) ?? Infinity) > 512 * 1024)
            break;
          if (!pending.has(path))
            pending.set(
              path,
              download(id, path).then(
                (data) => ({ data }),
                (error) => ({ error })
              )
            );
        }
      }
      const r = upstream.get(p) ?? null, l = here.get(p) ?? null;
      let base = state.base.get(p) ?? null;
      if (awaitingCopy.has(p)) continue;
      const conflict = state.conflicts.get(p);
      progress(done++, p);
      if (done % 25 === 0) await save();
      if (conflict) {
        if (conflict.kind !== "markers" || !l) continue;
        const text = await at(p, l);
        if (!text || hasMarkers(decode(text))) continue;
        base = conflict.remote;
        mark(p, base);
        state.conflicts.delete(p);
      }
      if (l === r) {
        mark(p, r);
        continue;
      }
      let incoming;
      const readRemote = (id) => incoming ?? (incoming = get(id, p));
      if (/\.md$/i.test(p) && state.conflicts.size && r && r !== base) {
        if (dependsOnConflict(await readRemote(r))) {
          deferred = true;
          continue;
        }
      }
      if (choice === "remote" || choice === "merge" && l === base) {
        await put(p, l, r ? await readRemote(r) : null);
        mark(p, r);
        continue;
      }
      if (choice === "local" || r === base) {
        if (choice === "local" && r) await local.backup(p, await readRemote(r));
        outgoing.set(p, l);
        continue;
      }
      if (!l || !r) {
        if (!l && r) await put(p, null, await readRemote(r));
        state.conflicts.set(p, { kind: "delete", remote: r, local: l ?? r });
        await save();
        continue;
      }
      const right = await readRemote(r);
      if (!/\.md$/i.test(p)) {
        const copy = sibling(p, taken);
        await put(copy, null, right);
        state.conflicts.set(p, { kind: "both", remote: r, local: l, copy });
        await save();
        continue;
      }
      const left = await at(p, l);
      if (!left) throw Error("\u6587\u4EF6\u5DF2\u79FB\u52A8");
      const result = mergeText(
        base ? decode(await get(base, p)) : void 0,
        decode(left),
        decode(right),
        run.branch,
        run.daily(p)
      );
      const bytes = encode(result.text);
      const merged = await blobId(bytes);
      state.writing = {
        path: p,
        after: merged,
        remote: r,
        markers: result.conflict
      };
      if (result.conflict) {
        await local.backup(p, right);
        state.conflicts.set(p, { kind: "markers", local: l, remote: r });
        await save();
        try {
          await put(p, l, bytes);
        } catch (e) {
          state.conflicts.delete(p);
          throw e;
        }
      } else {
        if (merged !== l) {
          await save();
          await put(p, l, bytes);
        }
        mark(p, r);
        if (merged !== r) outgoing.set(p, merged);
      }
      state.writing = void 0;
      await save();
    }
    for (const [p, id] of outgoing) {
      check();
      if (!id) {
        await at(p, null);
        continue;
      }
      if (!/\.md$/i.test(p)) continue;
      const b = await at(p, id);
      if (!b) continue;
      const text = decode(b);
      if (/^<<<<<<< HEAD\r?$/m.test(text) && /^>>>>>>> origin\//m.test(text)) {
        state.conflicts.set(p, {
          kind: "markers",
          local: id,
          remote: upstream.get(p) ?? null
        });
        outgoing.delete(p);
      } else if (dependsOnConflict(b)) outgoing.delete(p);
    }
    check();
    const count = outgoing.size;
    if (count) {
      state.sent = outgoing;
      await save();
      check();
    }
    const newHead = count ? await remote.publish(
      head,
      outgoing,
      async (p) => {
        check();
        const data = await at(p, outgoing.get(p) ?? null);
        if (!data) throw new Paused("\u6587\u4EF6\u5DF2\u79FB\u52A8");
        return data;
      },
      "Sync " + count + " file" + (count === 1 ? "" : "s") + " from " + run.device
    ) : head;
    for (const [p, id] of outgoing) mark(p, id);
    check();
    if (remote.finish) await remote.finish(newHead);
    state.sent = void 0;
    state.head = deferred ? void 0 : newHead;
    run.progress(
      paths.length,
      paths.length,
      0,
      0,
      void 0,
      report.equal.length
    );
    return {
      uploaded: count,
      changed: paths.length,
      conflicts: state.conflicts.size
    };
  } finally {
    await save();
  }
}

// src/sync/screen.ts
var SyncScreen = class {
  start(doc) {
    this.stop();
    const acquire = () => {
      this.release();
      if (doc.hidden) return;
      try {
        this.current = doc.defaultView?.navigator.wakeLock?.request("screen");
        void this.current?.catch(() => {
        });
      } catch {
      }
    };
    doc.addEventListener("visibilitychange", acquire);
    this.detach = () => doc.removeEventListener("visibilitychange", acquire);
    acquire();
  }
  release() {
    const request = this.current;
    this.current = void 0;
    if (request) void request.then((lock) => lock.release()).catch(() => {
    });
  }
  stop() {
    this.detach?.();
    this.detach = void 0;
    this.release();
  }
};

// src/sync/ui.ts
var import_obsidian12 = require("obsidian");
init_model();
var slug = false ? "" : "daily-folio";
var clientId = false ? "" : "Iv23lirlF54EwsJEjnmc";
function button2(el, label2, action2, primary = false) {
  const b = el.createEl("button", {
    text: label2,
    cls: primary ? "mod-cta" : ""
  });
  b.onclick = () => {
    if (b.disabled) return;
    b.disabled = true;
    void Promise.resolve().then(action2).catch((e) => {
      if (!(e instanceof Paused))
        new import_obsidian12.Notice(e instanceof Error ? e.message : "\u540C\u6B65\u5931\u8D25");
    }).finally(() => {
      b.disabled = false;
    });
  };
  return b;
}
function field(el, name, value, placeholder = "") {
  const row = el.createEl("label", { text: name });
  return row.createEl("input", {
    type: "text",
    value,
    placeholder,
    attr: { spellcheck: "false", autocomplete: "off" }
  });
}
function link2(el, title, href) {
  el.createEl("a", {
    text: title,
    href,
    attr: { target: "_blank", rel: "noopener noreferrer" }
  });
}
var SyncUI = class {
  constructor(s) {
    this.s = s;
    this.cancelled = false;
  }
  modal(title) {
    this.dialog?.close();
    const m = this.dialog = new import_obsidian12.Modal(this.s.app);
    m.setTitle(title);
    m.modalEl.addClass("df-sync-modal");
    m.contentEl.addClass("df-sync-sheet");
    m.onClose = () => {
      this.draw = void 0;
      this.dialog = void 0;
    };
    m.open();
    return m;
  }
  stop() {
    this.cancel();
    this.dialog?.close();
  }
  cancel() {
    this.cancelled = true;
    this.s.screen.stop();
  }
  refresh() {
    if (this.setting?.isConnected) this.setting.setText(this.s.label);
    if (this.manual?.isConnected) this.updateManual(this.manual);
    this.draw?.();
  }
  connected() {
    this.render?.();
  }
  controls(el, render) {
    const s = this.s, c = s.c;
    this.render = render;
    if (!c.binding) {
      if (s.app.loadLocalStorage("daily-folio-repo"))
        el.createEl("small", {
          text: "\u65E7\u7248\u4EC5\u540C\u6B65\u65E5\u8BB0\u3002\u786E\u8BA4\u5168\u5E93\u8303\u56F4\u540E\u624D\u4F1A\u542F\u52A8\u65B0\u7248\u540C\u6B65\u3002"
        });
      button2(el, "\u5F00\u59CB\u914D\u7F6E", () => this.setup(), true);
      return;
    }
    const status = button2(el, "", () => this.panel());
    status.addClass("df-sync-summary-link");
    status.setAttribute(
      "aria-label",
      "\u540C\u6B65\u72B6\u6001 \xB7 " + c.repo + " \xB7 " + c.branch
    );
    status.createSpan({ text: c.repo });
    this.setting = status.createEl("small", {
      text: s.label
    });
    this.manual = this.manualButton(el);
  }
  manualButton(el, close) {
    const action2 = el.createEl("button", { cls: "df-sync-manual" });
    action2.onclick = () => {
      if (this.s.busy) return;
      close?.();
      this.s.trigger("manual");
    };
    this.updateManual(action2);
    return action2;
  }
  updateManual(action2) {
    const s = this.s;
    action2.disabled = s.busy;
    action2.toggleClass("mod-cta", !s.busy);
    action2.setText(
      s.busy ? "\u540C\u6B65\u4E2D\u2026" : !s.c.confirmed ? "\u7EE7\u7EED\u540C\u6B65\u8BBE\u7F6E" : s.policy.offline ? "\u91CD\u65B0\u8FDE\u63A5" : "\u7ACB\u5373\u540C\u6B65"
    );
  }
  async setup(reuse = false) {
    const s = this.s;
    const c = {
      ...s.c,
      binding: crypto.randomUUID(),
      secret: "daily-folio-" + crypto.randomUUID()
    };
    if (!s.c.enabled) return;
    const m = this.modal("\u8FDE\u63A5 GitHub");
    const detectVault = async () => {
      let hasGit;
      try {
        hasGit = await s.app.vault.adapter.exists(".git");
      } catch {
        m.contentEl.empty();
        m.contentEl.createEl("p", { text: "\u65E0\u6CD5\u68C0\u67E5\u5E93\u76EE\u5F55\uFF0C\u8BF7\u68C0\u67E5\u8BFB\u53D6\u6743\u9650\u3002" });
        button2(m.contentEl, "\u91CD\u65B0\u68C0\u6D4B", detectVault);
        return;
      }
      if (this.dialog !== m || !s.c.enabled) return;
      m.contentEl.empty();
      await this.configureDialog(m, c, hasGit, reuse);
    };
    await detectVault();
  }
  async configureDialog(m, c, hasGit, reuse) {
    const s = this.s;
    const el = m.contentEl;
    let once = false;
    let live = true, keep = false, stored = false;
    const check = () => {
      if (!live || !s.c.enabled) throw new Paused("\u5DF2\u53D6\u6D88");
      if (!once && !s.network) throw Error("\u7B49\u5F85 Wi-Fi\uFF0C\u672A\u53D1\u9001\u8BF7\u6C42");
    };
    m.onClose = () => {
      live = false;
      this.dialog = void 0;
      if (!keep && stored && c.secret !== s.c.secret)
        s.credentials(c).write({ access_token: "" });
    };
    const retryNetwork = (target, task) => {
      once = false;
      if (s.network) {
        button2(target, "\u91CD\u8BD5", task);
        return;
      }
      button2(target, "\u4EC5\u5141\u8BB8\u672C\u6B21\u91CD\u8BD5\u548C\u9996\u6B21\u540C\u6B65", () => {
        once = true;
        return task();
      });
      button2(target, "\u5141\u8BB8\u79FB\u52A8\u7F51\u7EDC\u540C\u6B65\u5E76\u7EE7\u7EED", () => {
        s.c.mobileData = c.mobileData = true;
        s.persist();
        return task();
      });
    };
    const bind = (approval) => {
      check();
      const same = s.c.engine === c.engine && s.c.repo === c.repo && s.c.branch === c.branch;
      if (same && s.c.binding) c.binding = s.c.binding;
      const previous = s.c;
      keep = true;
      m.close();
      s.configure(c, true, once, approval);
      if (previous.secret && previous.secret !== c.secret)
        s.credentials(previous).write({ access_token: "" });
      this.render?.();
    };
    el.createEl("p", {
      text: "\u786E\u8BA4\u540E\u5C06\u540C\u6B65\u6574\u4E2A\u7B14\u8BB0\u5E93\uFF0C\u5E76\u5F00\u542F\u81EA\u52A8\u540C\u6B65\u3002"
    });
    let revision = 0;
    const review = async (target, guard) => {
      target.empty();
      if (s.active && s.c.engine === c.engine && s.c.repo === c.repo && s.c.branch === c.branch) {
        target.createEl("small", {
          text: "\u5DF2\u8FDE\u63A5\u6B64\u5206\u652F\uFF0C\u5C06\u4FDD\u7559\u672C\u673A\u540C\u6B65\u8BB0\u5F55\u3002"
        });
        button2(
          target,
          "\u786E\u8BA4\u540C\u6B65",
          () => {
            guard();
            bind();
          },
          true
        );
        return;
      }
      target.createEl("small", { text: "\u6B63\u5728\u6838\u5BF9\u672C\u5730\u548C\u8FDC\u7AEF\u6587\u4EF6\u2026" });
      const snapshot = await s.preview({ ...c }, guard);
      guard();
      target.empty();
      this.reviewControls(target, snapshot.report, true, (strategy) => {
        guard();
        bind({ review: snapshot, strategy });
      });
    };
    const body = el.createDiv({ cls: "df-connect" });
    c.engine = hasGit ? "git" : "api";
    if (hasGit) {
      m.setTitle("\u7CFB\u7EDF Git \xB7 \u786E\u8BA4\u4ED3\u5E93");
      if (!s.canGit) {
        body.createEl("p", {
          text: "\u6B64\u7B14\u8BB0\u5E93\u5DF2\u6709 Git \u5DE5\u4F5C\u533A\u3002\u79FB\u52A8\u7AEF\u65E0\u6CD5\u8C03\u7528\u7CFB\u7EDF Git\uFF0C\u8BF7\u5728\u7535\u8111\u4E0A\u6253\u5F00\u6B64\u5E93\u8FDB\u884C\u540C\u6B65\u3002\u8BF7\u4FDD\u7559 .git \u76EE\u5F55\u3002"
        });
        return;
      }
      const detect = async () => {
        body.empty();
        body.createEl("small", { text: "\u6B63\u5728\u8BFB\u53D6\u672C\u673A\u4E0A\u6E38\u5206\u652F\u2026" });
        try {
          const { git, root } = await s.desktop(c, check);
          const info = await git.identity(root);
          check();
          const match = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+\/[^/]+)$/.exec(
            info.url
          );
          if (!match) throw Error("\u4EC5\u652F\u6301 GitHub \u4E0A\u6E38\uFF0C\u8BF7\u68C0\u67E5\u8FDC\u7AEF\u5730\u5740");
          const { inferred, ...repo } = info;
          Object.assign(c, repo, { repo: repoName(match[1]), secret: "" });
          body.empty();
          body.createEl("strong", { text: c.repo });
          body.createEl("small", {
            text: (inferred ? "\u540C\u540D\u8FDC\u7AEF\u5206\u652F \xB7 " : "\u4E0A\u6E38\u5206\u652F \xB7 ") + info.remote + "/" + c.branch
          });
          body.createEl("p", {
            text: inferred ? "\u5F53\u524D\u5206\u652F\u672A\u5B8C\u6574\u914D\u7F6E\u4E0A\u6E38\u3002\u8BF7\u6838\u5BF9\u540C\u540D\u8FDC\u7AEF\u5206\u652F\uFF0C\u62FE\u65E5\u4E0D\u4F1A\u4FEE\u6539 Git \u914D\u7F6E\u3002" : "\u5DF2\u8BC6\u522B\u5F53\u524D\u5DE5\u4F5C\u533A\uFF0C\u4F7F\u7528\u672C\u673A Git \u51ED\u636E\u3002\u8BF7\u786E\u8BA4\u4ED3\u5E93\u7684\u53EF\u89C1\u8303\u56F4\u3002"
          });
          await review(body.createDiv(), check);
        } catch (error) {
          if (!live) return;
          body.empty();
          body.createEl("p", {
            text: error instanceof Error ? error.message : "\u8BFB\u53D6\u4E0A\u6E38\u5931\u8D25"
          });
          button2(body, "\u91CD\u65B0\u68C0\u6D4B", detect);
        }
      };
      await detect();
      return;
    }
    m.setTitle("GitHub API \xB7 \u8FDE\u63A5\u4ED3\u5E93");
    const show = () => {
      body.empty();
      if (!once && !s.network) {
        body.createEl("p", { text: "\u672A\u786E\u8BA4 Wi-Fi\uFF0C\u9ED8\u8BA4\u4E0D\u4F7F\u7528\u79FB\u52A8\u7F51\u7EDC\u3002" });
        button2(body, "\u4EC5\u5141\u8BB8\u672C\u6B21\u914D\u7F6E\u548C\u9996\u6B21\u540C\u6B65", () => {
          once = true;
          show();
        });
        button2(body, "\u5141\u8BB8\u79FB\u52A8\u7F51\u7EDC\u540C\u6B65\u5E76\u7EE7\u7EED", () => {
          s.c.mobileData = c.mobileData = true;
          s.persist();
          show();
        });
        return;
      }
      const choose = async () => {
        stored = true;
        body.empty();
        const dropdown = (title) => body.createEl("label", { text: title }).createEl("select", { attr: { "aria-label": title } });
        const repo = dropdown("\u4ED3\u5E93");
        const branch = dropdown("\u5206\u652F");
        const visibility = body.createEl("small");
        const preview = body.createDiv();
        const help = body.createEl("details");
        help.createEl("summary", { text: "\u627E\u4E0D\u5230\u4ED3\u5E93\uFF1F" });
        link2(
          help,
          "\u7BA1\u7406\u4ED3\u5E93\u6388\u6743 \u2197",
          c.client && slug ? "https://github.com/apps/" + encodeURIComponent(slug) + "/installations/new" : c.client ? "https://github.com/settings/installations" : "https://github.com/settings/personal-access-tokens"
        );
        link2(help, "\u65B0\u5EFA\u79C1\u6709\u4ED3\u5E93 \u2197", "https://github.com/new");
        help.createEl("p", {
          text: "\u521B\u5EFA\u4ED3\u5E93\u540E\uFF0C\u8BF7\u5148\u6388\u6743\u62FE\u65E5\u8BBF\u95EE\uFF0C\u518D\u5237\u65B0\u5217\u8868\u3002"
        });
        const load = async (task) => {
          const id = ++revision;
          const guard = () => {
            check();
            if (id !== revision) throw new Paused("\u9009\u62E9\u5DF2\u53D8\u66F4");
          };
          preview.empty();
          try {
            await task(guard);
          } catch (error) {
            if (!live || revision !== id) return;
            preview.empty();
            preview.createEl("small", {
              text: error instanceof Error ? error.message : "\u52A0\u8F7D\u5931\u8D25"
            });
            retryNetwork(preview, () => load(task));
          }
        };
        const inspect = async (guard) => {
          c.repo = repoName(repo.value);
          c.branch = branch.value;
          await review(preview, guard);
        };
        const selectRepo = async (guard) => {
          branch.empty();
          branch.disabled = true;
          visibility.setText("");
          if (!repo.value) return;
          preview.createEl("small", { text: "\u6B63\u5728\u9A8C\u8BC1\u4ED3\u5E93\u5E76\u8BFB\u53D6\u5206\u652F\u2026" });
          const selection = { ...c, repo: repoName(repo.value), branch: "" };
          const gh = s.github(selection, guard);
          const info = await gh.verify();
          const names = await gh.branches();
          guard();
          visibility.setText(
            info.private ? "\u79C1\u6709\u4ED3\u5E93" : "\u516C\u5F00\u4ED3\u5E93 \xB7 \u540C\u6B65\u7684\u7B14\u8BB0\u5C06\u5BF9\u6240\u6709\u4EBA\u53EF\u89C1"
          );
          if (!names.length) names.push(info.default_branch);
          for (const name of names)
            branch.createEl("option", {
              text: name + (name === info.default_branch ? "\uFF08\u9ED8\u8BA4\uFF09" : ""),
              value: name
            });
          branch.value = s.c.repo === repo.value && names.includes(s.c.branch) ? s.c.branch : names.includes(info.default_branch) ? info.default_branch : names[0];
          branch.disabled = false;
          await load(inspect);
        };
        const list = async (guard) => {
          help.open = false;
          repo.disabled = branch.disabled = true;
          repo.empty();
          branch.empty();
          visibility.setText("");
          preview.createEl("small", { text: "\u6B63\u5728\u8BFB\u53D6\u5DF2\u6388\u6743\u4ED3\u5E93\u2026" });
          const entries = await s.github(c, guard).repositories();
          guard();
          preview.empty();
          if (!entries.length) {
            preview.createEl("small", {
              text: "\u6CA1\u6709\u53EF\u7528\u4ED3\u5E93\uFF0C\u8BF7\u5148\u6388\u6743\u540E\u5237\u65B0\u3002"
            });
            help.open = true;
            return;
          }
          repo.createEl("option", {
            text: "\u9009\u62E9\u5DF2\u6388\u6743\u4ED3\u5E93",
            value: ""
          }).disabled = true;
          for (const entry of entries)
            repo.createEl("option", {
              text: entry.full_name,
              value: entry.full_name
            });
          repo.disabled = false;
          repo.value = entries.length === 1 ? entries[0].full_name : entries.some((r) => r.full_name === s.c.repo) ? s.c.repo : "";
          if (repo.value) await load(selectRepo);
        };
        repo.onchange = () => void load(selectRepo);
        branch.onchange = () => void load(inspect);
        if (c.secret === s.c.secret)
          button2(help, "\u91CD\u65B0\u767B\u5F55 GitHub", () => {
            revision++;
            reuse = false;
            c.secret = "daily-folio-" + crypto.randomUUID();
            once = false;
            show();
          });
        button2(help, "\u5237\u65B0\u4ED3\u5E93\u5217\u8868", () => load(list));
        await load(list);
      };
      if (reuse && s.c.engine === "api" && s.c.secret && s.c.binding) {
        c.secret = s.c.secret;
        void choose();
        return;
      }
      const client = field(
        body,
        "GitHub App Client ID",
        clientId || c.client,
        "\u8054\u8C03\u65F6\u586B\u5199\u516C\u5F00 Client ID"
      );
      if (clientId) client.parentElement.hidden = true;
      const code = body.createDiv();
      button2(
        body,
        "\u4F7F\u7528 GitHub \u767B\u5F55",
        async () => {
          if (!once && !s.network) {
            show();
            return;
          }
          c.client = client.value.trim();
          if (!c.client)
            throw Error("\u5C1A\u672A\u914D\u7F6E GitHub App Client ID\uFF0C\u53EF\u4F7F\u7528\u4E0B\u65B9\u4E2A\u4EBA\u4EE4\u724C");
          const gh = s.github(c, check);
          useToken.disabled = true;
          try {
            await gh.authorize((value) => {
              code.empty();
              code.createEl("strong", { text: value });
              link2(
                code,
                "\u5728 GitHub \u8F93\u5165\u8BBE\u5907\u7801 \u2197",
                "https://github.com/login/device"
              );
              button2(
                code,
                "\u590D\u5236\u8BBE\u5907\u7801",
                () => window.navigator.clipboard.writeText(value)
              );
            });
            await choose();
          } catch (error) {
            if (!live) return;
            code.empty();
            code.createEl("small", {
              text: error instanceof Error ? error.message : "\u767B\u5F55\u5931\u8D25"
            });
            once = false;
            if (!s.network) button2(code, "\u91CD\u8BD5", show);
          } finally {
            if (!stored) {
              useToken.disabled = false;
            }
          }
        },
        true
      );
      link2(
        body,
        "\u4E3A\u6240\u9009\u4ED3\u5E93\u5B89\u88C5\u6216\u914D\u7F6E GitHub App \u2197",
        slug ? "https://github.com/apps/" + encodeURIComponent(slug) + "/installations/new" : "https://github.com/settings/installations"
      );
      const token = field(
        body,
        "\u6216\u4F7F\u7528\u7EC6\u7C92\u5EA6\u4E2A\u4EBA\u4EE4\u724C",
        "",
        "\u4EC5\u4FDD\u5B58\u5728 Obsidian \u5BC6\u94A5\u5B58\u50A8"
      );
      token.type = "password";
      link2(
        body,
        "\u521B\u5EFA\u4EE4\u724C \u2197",
        "https://github.com/settings/personal-access-tokens/new?name=Daily+Folio&contents=write"
      );
      body.createEl("small", {
        text: "\u9009\u62E9 Only select repositories\uFF0C\u6307\u5B9A\u7B14\u8BB0\u4ED3\u5E93\u5E76\u6388\u4E88 Contents \u8BFB\u5199\u6743\u9650\u3002\u5BC6\u94A5\u5B58\u50A8\u53EF\u7531\u5176\u4ED6\u63D2\u4EF6\u8BBF\u95EE\uFF0C\u8BF7\u4EC5\u4F7F\u7528\u53EF\u4FE1\u63D2\u4EF6\u3002"
      });
      const useToken = button2(body, "\u4F7F\u7528\u4EE4\u724C", async () => {
        if (!once && !s.network) {
          show();
          return;
        }
        if (!token.value.trim()) throw Error("\u8BF7\u8F93\u5165\u4EE4\u724C");
        c.client = "";
        s.credentials(c).write({ access_token: token.value.trim() });
        token.value = "";
        await choose();
      });
    };
    show();
  }
  advanced() {
    const s = this.s, c = s.c;
    const m = this.modal("\u540C\u6B65\u8BBE\u7F6E"), el = m.contentEl;
    if (s.mobile)
      new import_obsidian12.Setting(el).setName("\u5141\u8BB8\u79FB\u52A8\u7F51\u7EDC\u540C\u6B65").addToggle(
        (t) => t.setValue(c.mobileData).onChange((value) => {
          c.mobileData = value;
          s.persist();
          if (value) s.trigger("focus");
        })
      );
    button2(
      el,
      "\u91CD\u65B0\u8FDE\u63A5 \xB7 " + (c.engine === "git" ? "\u7CFB\u7EDF Git" : "GitHub API"),
      () => this.setup()
    );
    const minutes = field(el, "\u81EA\u52A8\u62C9\u53D6\u95F4\u9694\uFF08\u5206\u949F\uFF09", String(c.minutes));
    const timeout = field(el, "\u7F51\u7EDC\u8D85\u65F6\uFF08\u79D2\uFF09", String(c.timeout));
    const exclusions2 = el.createEl("details", { cls: "df-sync-exclusions" });
    exclusions2.createEl("summary", { text: "\u6392\u9664\u89C4\u5219" });
    const label2 = exclusions2.createEl("label", {
      text: "\u6BCF\u884C\u4E00\u6761\uFF0C\u4EC5\u5728\u672C\u673A\u751F\u6548"
    });
    const rules = label2.createEl("textarea");
    rules.value = c.rules;
    exclusions2.createEl("small", {
      text: "\u4FDD\u7559\u5DF2\u6709 .gitignore\u3002\u5220\u9664\u9ED8\u8BA4\u6392\u9664\u9879\u53EF\u80FD\u540C\u6B65\u63D2\u4EF6\u548C\u8BBE\u5907\u914D\u7F6E\u3002"
    });
    const logs = el.createEl("details");
    logs.createEl("summary", { text: "\u672C\u673A\u540C\u6B65\u65E5\u5FD7" });
    logs.createEl("pre", { text: s.log.join("\n") || "\u6682\u65E0\u8BB0\u5F55" });
    button2(
      el,
      "\u4FDD\u5B58",
      () => {
        const n = Number(minutes.value), t = Number(timeout.value);
        if (![n, t].every((v) => Number.isInteger(v) && v > 0 && v <= 1440))
          throw Error("\u8BF7\u8F93\u5165 1 \u5230 1440 \u4E4B\u95F4\u7684\u6574\u6570");
        m.close();
        s.configure(
          {
            ...c,
            minutes: n,
            timeout: t,
            rules: rules.value,
            binding: rules.value === c.rules ? c.binding : crypto.randomUUID()
          },
          rules.value !== c.rules
        );
        this.render?.();
      },
      true
    );
    button2(el, "\u65AD\u5F00\u8FDE\u63A5", () => {
      const m2 = this.modal("\u65AD\u5F00\u6B64\u8BBE\u5907\u7684\u8FDE\u63A5\uFF1F");
      m2.contentEl.createEl("p", {
        text: "\u4FDD\u7559\u672C\u5730\u7B14\u8BB0\u548C\u8FDC\u7AEF\u6587\u4EF6\u3002\u91CD\u65B0\u7ED1\u5B9A\u65F6\u9700\u8981\u518D\u6B21\u786E\u8BA4\u5DEE\u5F02\u3002"
      });
      button2(
        m2.contentEl,
        "\u65AD\u5F00\u8FDE\u63A5",
        () => {
          m2.close();
          s.configure({
            ...c,
            binding: "",
            secret: "",
            url: void 0,
            remote: void 0
          });
          this.render?.();
          if (c.secret) s.credentials(c).write({ access_token: "" });
        },
        true
      );
    });
  }
  allowNetwork() {
    const m = this.modal("\u672A\u786E\u8BA4 Wi-Fi");
    button2(m.contentEl, "\u59CB\u7EC8\u5141\u8BB8\u79FB\u52A8\u7F51\u7EDC\u540C\u6B65", () => {
      this.s.c.mobileData = true;
      this.s.persist();
      m.close();
      this.s.trigger("manual");
    });
    m.contentEl.createEl("p", {
      text: "\u672C\u6B21\u540C\u6B65\u53EF\u80FD\u4F7F\u7528\u79FB\u52A8\u6D41\u91CF\uFF0C\u4E4B\u540E\u4ECD\u4EC5\u5728 Wi-Fi \u4E0B\u81EA\u52A8\u540C\u6B65\u3002"
    });
    button2(
      m.contentEl,
      "\u4EC5\u672C\u6B21\u5141\u8BB8",
      () => {
        m.close();
        this.s.trigger("manual", true);
      },
      true
    );
  }
  async resolveText(path) {
    const draft = await this.s.textConflict(path);
    const parsed = splitConflict(draft.text);
    const m = this.modal("\u89E3\u51B3\u51B2\u7A81");
    m.modalEl.addClass("df-merge-modal");
    const el = m.contentEl;
    el.createEl("small", { text: path });
    const choices = [];
    const compare = el.createDiv({ cls: "df-merge-compare" });
    const result = el.createDiv({ cls: "df-merge-result" });
    const label2 = result.createEl("label", { text: "\u5408\u5E76\u7ED3\u679C \xB7 \u53EF\u76F4\u63A5\u7F16\u8F91" });
    const editor = label2.createEl("textarea", {
      attr: { "aria-label": "\u5408\u5E76\u7ED3\u679C", spellcheck: "false" }
    });
    const actions = result.createDiv({ cls: "df-merge-actions" });
    const showEditor = (text) => {
      compare.hidden = true;
      result.hidden = false;
      editor.value = text;
      editor.focus();
    };
    if (parsed) {
      result.hidden = true;
      const { blocks } = parsed;
      const info = compare.createEl("small");
      for (const [i, block] of blocks.entries()) {
        const section = compare.createEl("section");
        if (blocks.length > 1)
          section.createEl("strong", {
            text: "\u51B2\u7A81 " + (i + 1) + " / " + blocks.length
          });
        const grid = section.createDiv({ cls: "df-merge-grid" });
        const select = (choice) => {
          choices[i] = choice;
          for (const [key, b] of options)
            b.setAttribute("aria-pressed", String(choice === key));
          refresh();
        };
        const options = /* @__PURE__ */ new Map();
        for (const side of ["local", "remote"]) {
          const col = grid.createDiv();
          const name = side === "local" ? "\u672C\u5730" : "\u8FDC\u7AEF";
          col.createEl("strong", { text: name });
          col.createEl("pre", {
            text: block[side].length ? block[side].join("\n") : "\uFF08\u8FD9\u6BB5\u5DF2\u5220\u9664\uFF09"
          });
          options.set(
            side,
            button2(col, "\u4FDD\u7559" + name, () => select(side))
          );
        }
        options.set(
          "both",
          button2(section, "\u4FDD\u7559\u4E24\u8FB9\uFF08\u672C\u5730\u5728\u524D\uFF09", () => select("both"))
        );
      }
      const footer = compare.createDiv({ cls: "df-merge-actions" });
      button2(footer, "\u53D6\u6D88", () => m.close());
      const edit = button2(
        footer,
        "\u7F16\u8F91\u5408\u5E76\u7ED3\u679C",
        () => showEditor(parsed.compose(choices)),
        true
      );
      const refresh = () => {
        const left = blocks.length - choices.filter(Boolean).length;
        info.setText(
          left ? "\u8FD8\u6709 " + left + " \u5904\u9700\u8981\u9009\u62E9\u3002\u4E0B\u4E00\u6B65\u53EF\u7F16\u8F91\u5168\u6587\u3002" : "\u5DF2\u9009\u5B8C\uFF0C\u8BF7\u6838\u5BF9\u5408\u5E76\u7ED3\u679C\u3002"
        );
        edit.disabled = left > 0;
      };
      refresh();
      button2(actions, "\u91CD\u65B0\u9009\u62E9", () => {
        if (discard.hidden && editor.value !== parsed.compose(choices)) {
          discard.hidden = false;
          return;
        }
        discard.hidden = true;
        result.hidden = true;
        compare.hidden = false;
      });
      const discard = result.createEl("small", {
        text: "\u91CD\u65B0\u9009\u62E9\u4F1A\u653E\u5F03\u624B\u52A8\u7F16\u8F91\u3002\u518D\u6B21\u70B9\u51FB\u300C\u91CD\u65B0\u9009\u62E9\u300D\u786E\u8BA4\u3002"
      });
      discard.hidden = true;
      editor.oninput = () => {
        discard.hidden = true;
      };
    } else {
      showEditor(draft.text);
      label2.createEl("small", { text: "\u8BF7\u6838\u5BF9\u5168\u6587\uFF0C\u6E05\u9664\u6240\u6709\u51B2\u7A81\u6807\u8BB0\u540E\u4FDD\u5B58\u3002" });
    }
    button2(actions, "\u53D6\u6D88", () => m.close());
    button2(
      actions,
      this.s.policy.offline || this.s.awaitingUser || !this.s.network || window.navigator.onLine === false || this.s.state.conflicts.size > 1 ? "\u4FDD\u5B58\u5230\u672C\u5730" : "\u4FDD\u5B58\u5E76\u540C\u6B65",
      async () => {
        await draft.save(editor.value);
        m.close();
      },
      true
    );
  }
  panel() {
    const s = this.s;
    if (s.awaitingUser && !s.busy && !s.policy.auth && Date.now() >= s.policy.retryAt && window.navigator.onLine !== false) {
      s.trigger("manual");
      return;
    }
    if (this.draw && this.dialog) return;
    const m = this.modal("\u540C\u6B65\u72B6\u6001");
    const el = m.contentEl;
    const label2 = el.createEl("strong");
    button2(el, s.c.repo + " \xB7 " + s.c.branch, () => this.setup(true));
    const message = el.createEl("small");
    const paths = el.createDiv();
    const manual = this.manualButton(el, () => m.close());
    button2(el, "\u540C\u6B65\u8BBE\u7F6E", () => this.advanced());
    button2(el, "\u6536\u8D77", () => m.close());
    const cancel = button2(el, "\u53D6\u6D88\u672C\u6B21\u540C\u6B65", () => this.cancel());
    this.draw = () => {
      cancel.hidden = !s.busy;
      label2.setText(s.busy ? "\u540C\u6B65\u8FDB\u5EA6" : s.label);
      const count = s.state.conflicts.size;
      message.setText(
        s.busy ? s.progress : count ? count + " \u4E2A\u6587\u4EF6\u9700\u8981\u5904\u7406" : s.last ? "\u4E0A\u6B21\u540C\u6B65 " + s.last : ""
      );
      this.updateManual(manual);
      paths.empty();
      for (const [p, item] of s.state.conflicts) {
        const row = paths.createDiv({ cls: "df-conflict-row" });
        if (item.kind === "markers")
          button2(row, "\u89E3\u51B3\u51B2\u7A81", () => this.resolveText(p), true);
        button2(row, p, async () => {
          const file = s.app.vault.getFileByPath(p);
          if (file) {
            m.close();
            await s.app.workspace.getLeaf("tab").openFile(file);
          } else new import_obsidian12.Notice("\u8BF7\u5728\u6587\u4EF6\u7BA1\u7406\u5668\u4E2D\u68C0\u67E5 " + p);
        });
        if (item.kind !== "markers") {
          paths.createEl("small", {
            text: item.copy ? "\u8FDC\u7AEF\u526F\u672C \xB7 " + item.copy : "\u53E6\u4E00\u7AEF\u5DF2\u5220\u9664\u6B64\u6587\u4EF6"
          });
          button2(
            paths,
            item.copy ? "\u786E\u8BA4\u4FDD\u7559\u4E24\u4EFD" : "\u4FDD\u7559\u4FEE\u6539",
            () => s.resolve(p, false)
          );
          if (!item.copy) button2(paths, "\u786E\u8BA4\u5220\u9664", () => s.resolve(p, true));
        }
      }
    };
    this.draw();
  }
  reviewControls(el, report, first, submit) {
    const summary = el.createEl("details", { cls: "df-sync-summary" });
    summary.createEl("summary", {
      text: [
        ...report.equal.length ? ["\u5DF2\u8DF3\u8FC7\u76F8\u540C\u6587\u4EF6 " + report.equal.length] : [],
        "\u672C\u5730\u53D8\u66F4 " + report.local.length,
        "\u8FDC\u7AEF\u53D8\u66F4 " + report.remote.length,
        "\u53CC\u65B9\u4E0D\u540C " + report.both.length,
        ...report.removed.length ? ["\u6D89\u53CA\u5220\u9664 " + report.removed.length] : []
      ].join(" \xB7 ")
    });
    for (const [key, label2] of [
      ["equal", "\u76F8\u540C"],
      ["local", "\u672C\u5730\u53D8\u66F4"],
      ["remote", "\u8FDC\u7AEF\u53D8\u66F4"],
      ["both", "\u53CC\u65B9\u4E0D\u540C"],
      ["removed", "\u6D89\u53CA\u5220\u9664"],
      ["excluded", "\u5DF2\u6392\u9664"]
    ]) {
      if (!report[key].length) continue;
      const list = summary.createEl("details");
      list.createEl("summary", { text: label2 + " \xB7 " + report[key].length });
      list.ontoggle = () => {
        if (list.open && !list.querySelector("pre"))
          list.createEl("pre", { text: report[key].join("\n") });
      };
    }
    const select = el.createEl("label", { text: "\u540C\u6B65\u65B9\u5F0F" }).createEl("select", {
      attr: { "aria-label": "\u540C\u6B65\u7B56\u7565" }
    });
    select.createEl("option", { value: "merge", text: "\u5408\u5E76\uFF0C\u4FDD\u7559\u53CC\u65B9\u4FEE\u6539" });
    if (first) {
      select.createEl("option", {
        value: "local",
        text: "\u4EE5\u672C\u5730\u4E3A\u51C6\uFF0C\u5220\u9664\u8FDC\u7AEF\u72EC\u6709\u6587\u4EF6"
      });
      select.createEl("option", {
        value: "remote",
        text: "\u4EE5\u8FDC\u7AEF\u4E3A\u51C6\uFF0C\u5220\u9664\u672C\u5730\u72EC\u6709\u6587\u4EF6"
      });
    }
    const confirm = button2(
      el,
      "\u786E\u8BA4\u540C\u6B65",
      () => {
        if (select.value !== "merge" && !select.disabled) {
          select.disabled = true;
          confirm.setText("\u5DF2\u6838\u5BF9\u8986\u76D6\u4E0E\u5220\u9664\u8303\u56F4\uFF0C\u7EE7\u7EED");
          return;
        }
        submit(select.value);
      },
      true
    );
  }
  confirm(report, first, changed = false) {
    const m = this.modal(first ? "\u9996\u6B21\u540C\u6B65\u786E\u8BA4" : "\u786E\u8BA4\u6279\u91CF\u53D8\u66F4"), el = m.contentEl;
    el.createEl("p", { text: this.s.c.repo + " \xB7 " + this.s.c.branch });
    if (changed)
      el.createEl("small", { text: "\u6587\u4EF6\u5728\u9884\u89C8\u540E\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6838\u5BF9\u3002" });
    return new Promise((resolve, reject) => {
      const close = m.onClose.bind(m);
      m.onClose = () => {
        close.call(m);
        reject(new Paused("\u7B49\u5F85\u786E\u8BA4"));
      };
      this.reviewControls(el, report, first, (strategy) => {
        resolve(strategy);
        m.close();
      });
    });
  }
};

// src/sync/controller.ts
var configKey = "daily-folio-sync";
var SyncController = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.state = emptyState();
    this.policy = new Policy();
    this.busy = false;
    this.status = "\u5F85\u540C\u6B65";
    this.last = "";
    this.log = [];
    this.counts = "";
    this.screen = new SyncScreen();
    this.progress = "";
    this.session = 0;
    this.stopped = false;
    this.cleanup = [];
    this.changed = /* @__PURE__ */ new Set();
    this.lastError = "";
    this.seenNetworkLoss = false;
    this.lastStart = 0;
    this.ready = false;
    this.awaitingUser = false;
    this.failuresShown = /* @__PURE__ */ new Set();
    this.c = {
      ...defaults2(this.app.vault.configDir),
      ...this.app.loadLocalStorage(configKey)
    };
  }
  get app() {
    return this.plugin.app;
  }
  get ui() {
    return this.currentUI ?? (this.currentUI = new SyncUI(this));
  }
  get active() {
    return this.c.enabled && !!this.c.binding && !!this.c.confirmed;
  }
  get canGit() {
    return import_obsidian13.Platform.isDesktopApp;
  }
  get mobile() {
    return !!import_obsidian13.Platform.isMobile;
  }
  get label() {
    return this.busy ? "\u540C\u6B65\u4E2D \xB7 " + this.progress : this.awaitingUser ? "\u5F85\u5BA1\u67E5" : this.policy.offline ? "\u79BB\u7EBF\u4F7F\u7528" : this.state.conflicts.size ? "\u5B58\u5728\u51B2\u7A81 \xB7 " + this.state.conflicts.size : this.status;
  }
  get network() {
    const nav = window.navigator;
    return wifiAllowed(this.mobile, this.c.mobileData, nav.connection?.type);
  }
  credentials(c) {
    const app = this.app;
    const storage = app.secretStorage;
    if (!storage)
      throw Error("GitHub \u767B\u5F55\u9700\u8981\u652F\u6301\u5BC6\u94A5\u5B58\u50A8\u7684 Obsidian \u7248\u672C\uFF0C\u8BF7\u5347\u7EA7");
    return {
      read: () => {
        const value = storage.getSecret(c.secret);
        return value ? JSON.parse(value) : null;
      },
      write: (t) => storage.setSecret(c.secret, JSON.stringify(t))
    };
  }
  github(c, check) {
    return new GitHub(c, import_obsidian13.requestUrl, this.credentials(c), check, (message) => {
      if (c === this.c) this.record(message);
    });
  }
  async desktop(c, check) {
    const adapter = this.app.vault.adapter;
    if (this.canGit && adapter instanceof import_obsidian13.FileSystemAdapter) {
      const git = (await Promise.resolve().then(() => (init_git(), git_exports))).createGit(
        import_obsidian13.Platform,
        c.timeout,
        check
      );
      return { git, root: adapter.getBasePath() };
    }
    throw Error("\u8BF7\u5728 Obsidian \u684C\u9762\u7AEF\u6253\u5F00\u672C\u5730 Git \u5DE5\u4F5C\u533A");
  }
  renderSetting(setting) {
    const container = setting.settingEl.createDiv({ cls: "df-sync-controls" });
    const render = () => {
      container.empty();
      if (!this.c.enabled) return;
      this.ui.controls(container, render);
    };
    setting.settingEl.addClass("df-sync-setting");
    setting.addToggle(
      (toggle) => toggle.setValue(this.c.enabled).onChange((value) => {
        this.configure({ ...this.c, enabled: value });
        render();
      })
    );
    render();
  }
  persist() {
    this.app.saveLocalStorage(configKey, this.c);
  }
  async connection(c, check) {
    let remote;
    let safe = async () => {
    };
    const isGit = await this.app.vault.adapter.exists(".git");
    if (c.engine === "git") {
      const { git, root } = await this.desktop(c, check);
      remote = git.repository(root, {
        branch: c.branch,
        remote: c.remote,
        url: c.url
      });
      safe = (path) => git.safePath(root, path);
    } else {
      if (isGit)
        throw Error("\u68C0\u6D4B\u5230 Git \u5DE5\u4F5C\u533A\uFF0C\u8BF7\u5728\u684C\u9762\u7AEF\u91CD\u65B0\u914D\u7F6E\u540C\u6B65\u4EE5\u4F7F\u7528\u7CFB\u7EDF Git");
      remote = this.github(c, check);
    }
    return { remote, safe };
  }
  async preview(c, check) {
    const { remote, safe } = await this.connection(c, check);
    const plan = await scan2({
      state: emptyState(),
      remote,
      local: readVault(this.app, check, safe),
      rules: c.rules,
      check
    });
    if (!plan) throw Error("\u65E0\u6CD5\u83B7\u53D6\u540C\u6B65\u9884\u89C8");
    const { head, here, report } = plan;
    return { head, here, report };
  }
  configure(next, preview = false, once = false, approval) {
    this.approval = approval;
    if (next.binding !== this.c.binding) next.confirmed = false;
    this.stop();
    this.c = next;
    this.persist();
    this.policy = new Policy();
    this.state = emptyState();
    this.counts = "";
    this.lastError = "";
    this.failuresShown.clear();
    this.status = "\u5F85\u540C\u6B65";
    this.changed.clear();
    this.last = "";
    this.progress = "";
    if (this.active || preview) this.start(preview, once);
    this.plugin.refresh();
  }
  start(preview = false, once = false) {
    if (!this.active && !preview || this.stopped || this.store) return;
    const id = this.session;
    const sessionKey = "daily-folio-queue-" + this.c.binding;
    this.awaitingUser = !!this.app.loadLocalStorage(
      "daily-folio-review-" + this.c.binding
    );
    this.changed = new Set(
      this.app.loadLocalStorage(sessionKey)
    );
    this.policy.manual = !!this.app.loadLocalStorage(
      "daily-folio-offline-" + this.c.binding
    );
    this.log = this.app.loadLocalStorage("daily-folio-log-" + this.c.binding) ?? [];
    const store = this.store = new DeviceStore(this.c.binding);
    void (async () => {
      await this.running;
      if (id !== this.session) return;
      this.state = await store.load();
      if (id !== this.session) return;
      this.ready = true;
      if (this.active) this.watch();
      if ((this.policy.manual || this.awaitingUser) && !preview) this.paint();
      else this.trigger(preview ? "manual" : "start", once);
    })().catch(() => {
      if (id === this.session) this.warn("\u65E0\u6CD5\u8BFB\u53D6\u672C\u673A\u540C\u6B65\u8BB0\u5F55");
    });
  }
  watch() {
    const sessionKey = "daily-folio-queue-" + this.c.binding;
    const vault = this.app.vault;
    const change = (path) => {
      if (protectedPath(path)) return;
      this.changed.add(path);
      if (this.changed.size === 1) this.app.saveLocalStorage(sessionKey, ["*"]);
      this.state.stamps.delete(path);
      this.status = "\u5F85\u540C\u6B65";
      if (!this.busy) {
        this.paint();
        this.schedule();
      }
    };
    for (const event of ["create", "modify", "delete"]) {
      const ref = vault.on(event, (f) => change(f.path));
      this.cleanup.push(() => vault.offref(ref));
    }
    const rename = vault.on("rename", (f, old) => {
      change(old);
      change(f.path);
    });
    this.cleanup.push(() => vault.offref(rename));
    const listen = (target, event, fn) => {
      target.addEventListener(event, fn);
      this.cleanup.push(() => target.removeEventListener(event, fn));
    };
    const doc = this.app.workspace.containerEl.ownerDocument;
    listen(
      doc,
      "visibilitychange",
      () => this.trigger(doc.hidden ? "hide" : "focus")
    );
    listen(window, "focus", () => this.trigger("focus"));
    listen(window, "offline", () => {
      this.seenNetworkLoss = true;
      this.status = "\u79BB\u7EBF\u4F7F\u7528";
      this.paint();
    });
    listen(window, "online", () => {
      if (this.seenNetworkLoss) {
        this.seenNetworkLoss = false;
        this.trigger("online");
      }
    });
    const interval = window.setInterval(() => {
      if (!doc.hidden) this.trigger("timer");
    }, this.c.minutes * 6e4);
    this.cleanup.push(() => window.clearInterval(interval));
    if (!this.mobile) {
      this.bar = this.plugin.addStatusBarItem();
      this.bar.addClass("df-sync-icon");
      this.bar.onclick = () => this.ui.panel();
    }
    const commands = [
      ["sync", "\u7ACB\u5373\u540C\u6B65", () => this.trigger("manual")],
      ["sync-status", "\u67E5\u770B\u540C\u6B65\u72B6\u6001", () => this.ui.panel()],
      ["sync-offline", "\u5207\u6362\u79BB\u7EBF\u6A21\u5F0F", () => this.toggleOffline()],
      [
        "sync-resolve",
        "\u89E3\u51B3\u540C\u6B65\u51B2\u7A81",
        () => {
          const [path] = this.state.conflicts.keys();
          if (path && this.state.conflicts.size === 1 && this.state.conflicts.get(path)?.kind === "markers")
            void this.ui.resolveText(path).catch(
              (e) => new import_obsidian13.Notice(e instanceof Error ? e.message : "\u65E0\u6CD5\u8BFB\u53D6\u51B2\u7A81")
            );
          else this.ui.panel();
        }
      ]
    ];
    for (const [key, name, callback] of commands) {
      this.plugin.addCommand({ id: key, name, callback });
      this.cleanup.push(() => this.plugin.removeCommand(key));
    }
    this.paint();
  }
  schedule() {
    window.clearTimeout(this.timer);
    if (!this.policy.offline)
      this.timer = window.setTimeout(
        () => this.trigger("change"),
        this.mobile ? 3e3 : 3e4
      );
  }
  pending(value) {
    this.awaitingUser = value;
    this.app.saveLocalStorage("daily-folio-review-" + this.c.binding, value);
  }
  stop() {
    this.screen.stop();
    this.session++;
    this.ready = false;
    this.awaitingUser = false;
    this.busy = false;
    this.currentUI?.stop();
    for (const release of this.cleanup.splice(0)) release();
    window.clearTimeout(this.timer);
    this.bar?.remove();
    this.bar = void 0;
    const old = this.store;
    this.store = void 0;
    if (old)
      void (this.running ?? Promise.resolve()).finally(() => old.close()).catch(() => {
      });
  }
  unload() {
    this.stopped = true;
    this.stop();
  }
  async conflictFile(path) {
    if (!this.store || this.busy) throw Error("\u8BF7\u7B49\u5F85\u540C\u6B65\u7ED3\u675F");
    const item = this.state.conflicts.get(path);
    if (!item) throw Error("\u51B2\u7A81\u5DF2\u5904\u7406\uFF0C\u8BF7\u5237\u65B0");
    const id = this.session;
    const check = () => {
      if (id !== this.session || this.state.conflicts.get(path) !== item)
        throw Error("\u51B2\u7A81\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00");
      if (this.busy) throw Error("\u8BF7\u7B49\u5F85\u540C\u6B65\u7ED3\u675F");
    };
    const store = this.store;
    const desktop = this.c.engine === "git" ? await this.desktop(this.c, check) : null;
    const local = localVault(
      this.app,
      store,
      check,
      desktop ? (path2) => desktop.git.safePath(desktop.root, path2) : async () => {
      }
    );
    const current = await local.read(path);
    if (!current) throw Error("\u8BF7\u5148\u6062\u590D\u5F85\u786E\u8BA4\u7684\u6587\u4EF6");
    return { current, item, store, local, check };
  }
  async textConflict(path) {
    const { current, item, store, local, check } = await this.conflictFile(path);
    if (item.kind !== "markers") throw Error("\u8BF7\u91CD\u65B0\u6253\u5F00\u540C\u6B65\u72B6\u6001");
    const text = decode(current);
    const expected = await blobId(current);
    return {
      text,
      save: async (result) => {
        if (hasMarkers(result)) throw Error("\u8BF7\u6E05\u9664\u5269\u4F59\u7684\u51B2\u7A81\u6807\u8BB0");
        check();
        await store.backup(path, current);
        const next = text.includes("\r\n") ? result.replaceAll("\n", "\r\n") : result;
        await local.replace(path, expected, encode(next));
        check();
        this.state.stamps.delete(path);
        await this.finishConflict(path);
      }
    };
  }
  async resolve(path, remove) {
    const { current, item, store, local, check } = await this.conflictFile(path);
    if (item.kind === "markers") return;
    if (item.copy && !await local.read(item.copy))
      throw Error("\u8BF7\u5148\u6062\u590D\u8FDC\u7AEF\u526F\u672C\uFF0C\u518D\u786E\u8BA4\u4FDD\u7559\u4E24\u4EFD");
    if (remove) {
      if (await blobId(current) !== item.local)
        throw Error("\u539F\u6587\u5DF2\u6709\u65B0\u4FEE\u6539\uFF0C\u8BF7\u5148\u4FDD\u7559\u5E76\u68C0\u67E5");
      await store.backup(path, current);
      await local.replace(path, item.local, null);
    }
    check();
    await this.finishConflict(path);
  }
  async finishConflict(path) {
    const item = this.state.conflicts.get(path);
    if (!item || !this.store) return;
    if (item.remote) this.state.base.set(path, item.remote);
    else this.state.base.delete(path);
    this.state.head = void 0;
    this.state.conflicts.delete(path);
    const session2 = this.session;
    await this.store.save(this.state);
    if (session2 !== this.session) return;
    this.status = "\u5F85\u540C\u6B65";
    this.paint();
    window.clearTimeout(this.timer);
    if (!this.state.conflicts.size && !this.policy.offline && !this.awaitingUser && window.navigator.onLine !== false)
      this.trigger("change");
  }
  toggleOffline() {
    this.policy.manual = !this.policy.offline;
    this.app.saveLocalStorage(
      "daily-folio-offline-" + this.c.binding,
      this.policy.manual
    );
    if (this.policy.manual) this.currentUI?.cancel();
    else this.trigger("manual");
    this.paint();
  }
  icon(el) {
    const name = this.label;
    const icon = this.awaitingUser && !this.busy ? "cloud-alert" : this.busy ? "refresh-cw" : name === "\u79BB\u7EBF\u4F7F\u7528" ? "cloud-off" : this.state.conflicts.size ? "cloud-alert" : name === "\u5DF2\u540C\u6B65" ? "cloud-check" : "cloud-upload";
    el.empty();
    (0, import_obsidian13.setIcon)(el, icon);
    el.setAttribute("aria-label", name);
    el.title = [name, this.last, this.lastError].filter(Boolean).join(" \xB7 ");
    el.toggleClass("is-syncing", this.busy);
    el.toggleClass(
      "has-conflicts",
      this.awaitingUser || !!this.state.conflicts.size
    );
  }
  paint() {
    if (this.bar) this.icon(this.bar);
    for (const leaf of this.app.workspace.getLeavesOfType("daily-folio")) {
      const el = leaf.view.containerEl.querySelector(".df-sync-icon");
      if (el) this.icon(el);
    }
    this.currentUI?.refresh();
  }
  record(message) {
    this.log.unshift((/* @__PURE__ */ new Date()).toLocaleString() + " \xB7 " + message);
    this.log.length = Math.min(this.log.length, 30);
    this.app.saveLocalStorage("daily-folio-log-" + this.c.binding, this.log);
  }
  warn(message, key = message) {
    this.status = "\u5F85\u540C\u6B65";
    if (!this.failuresShown.has(key)) {
      this.failuresShown.add(key);
      new import_obsidian13.Notice(message, 7e3);
      this.record(message);
    }
    this.lastError = message;
    this.paint();
  }
  trigger(why, once = false) {
    if (why === "manual" && !this.store && this.c.enabled && this.c.binding) {
      this.start(true);
      return;
    }
    if (!this.ready || !this.c.enabled || this.stopped || this.busy) return;
    if (why !== "manual" && (!this.active || this.awaitingUser)) return;
    if (!this.policy.allow(why)) {
      if (why === "manual")
        new import_obsidian13.Notice(
          this.policy.auth ? "\u8BF7\u91CD\u65B0\u8FDE\u63A5 GitHub" : "GitHub \u9650\u6D41\u4E2D\uFF0C\u7A0D\u540E\u91CD\u8BD5"
        );
      return;
    }
    if (why === "focus" && Date.now() - this.lastStart < 2e3) return;
    if (!this.network && !once) {
      this.status = "\u7B49\u5F85 Wi-Fi";
      this.paint();
      if (why === "manual") this.ui.allowNetwork();
      return;
    }
    if (why === "manual") {
      this.policy.manual = false;
      this.app.saveLocalStorage("daily-folio-offline-" + this.c.binding, false);
    }
    if (window.navigator.onLine === false) {
      this.seenNetworkLoss = true;
      this.status = "\u79BB\u7EBF\u4F7F\u7528";
      this.paint();
      return;
    }
    const id = this.session;
    window.clearTimeout(this.timer);
    this.lastStart = Date.now();
    this.ui.cancelled = false;
    this.busy = true;
    this.progress = "\u68C0\u67E5\u8FDC\u7AEF\u66F4\u65B0";
    this.paint();
    const previous = this.running;
    this.running = (async () => {
      await previous;
      if (this.session === id) await this.run(id, why, once);
    })();
  }
  async run(id, why, once) {
    const { c, state, policy, approval } = this;
    this.approval = void 0;
    const store = this.store;
    const ui = this.ui;
    const check = () => {
      if (id !== this.session || policy.manual || ui.cancelled)
        throw new Paused("\u5DF2\u6682\u505C");
      if (!once && !this.network) throw new Paused("\u7B49\u5F85 Wi-Fi");
    };
    const keepAwake = () => {
      if (this.mobile)
        this.screen.start(this.app.workspace.containerEl.ownerDocument);
    };
    const before = state.conflicts.size;
    const dirty = this.changed;
    this.changed = /* @__PURE__ */ new Set();
    if (dirty.has("*")) state.stamps.clear();
    else for (const p of dirty) state.stamps.delete(p);
    try {
      keepAwake();
      const { remote, safe } = await this.connection(c, check);
      const local = localVault(this.app, store, check, safe);
      const result = await synchronize({
        state,
        reviewPending: this.awaitingUser,
        quick: why === "focus" && !dirty.size,
        local,
        remote,
        check,
        device: import_obsidian13.Platform.isIosApp ? "iPhone" : import_obsidian13.Platform.isMacOS ? "MacBook" : this.mobile ? "Mobile" : "Desktop",
        rules: c.rules,
        branch: c.branch,
        daily: (path) => !!this.plugin.catalog.source.key(path),
        save: () => store.save(state),
        confirm: async (report, first, current, changed) => {
          check();
          if (!this.awaitingUser) this.pending(true);
          if (why !== "manual") throw new Paused("\u7B49\u5F85\u786E\u8BA4");
          let strategy;
          if (first && !changed && approval && matches(approval.review, current)) {
            strategy = approval.strategy;
          } else {
            this.screen.stop();
            strategy = await ui.confirm(report, first, changed || !!approval);
            check();
            keepAwake();
          }
          check();
          return strategy;
        },
        approved: () => {
          check();
          if (!c.confirmed) {
            c.confirmed = true;
            this.persist();
            this.watch();
            ui.connected();
            this.plugin.refresh();
          }
          this.pending(false);
        },
        checking: (checked, total) => {
          this.progress = "\u6838\u5BF9\u672C\u5730\u6587\u4EF6 " + checked + " / " + total;
          this.paint();
        },
        progress: (done, total, up, down, path, skipped = 0) => {
          this.progress = (skipped ? "\u5DF2\u8DF3\u8FC7 " + skipped + " \u4E2A\u76F8\u540C\u6587\u4EF6 \xB7 " : "") + "\u5269\u4F59 " + (total - done) + " \u4E2A\u6587\u4EF6" + (path ? " \xB7 " + path : "");
          this.counts = "\u2191 " + up + "   \u2193 " + down;
          if (done % 10 === 0 || done === total) this.paint();
        }
      });
      check();
      if (this.awaitingUser) this.pending(false);
      policy.success();
      this.last = (/* @__PURE__ */ new Date()).toLocaleString();
      for (const path of this.changed) {
        check();
        if ((await this.app.vault.adapter.stat(path))?.type === "folder") {
          this.changed.delete(path);
          continue;
        }
        const content = await local.read(path);
        if ((content ? await blobId(content) : void 0) === state.base.get(path))
          this.changed.delete(path);
      }
      this.status = this.changed.size ? "\u5F85\u540C\u6B65" : "\u5DF2\u540C\u6B65";
      if (this.changed.size) this.schedule();
      if (result.changed || why === "manual")
        this.record(
          "\u68C0\u67E5 " + result.changed + " \u9879\uFF0C\u4E0A\u4F20 " + result.uploaded + " \u9879\uFF0C\u51B2\u7A81 " + result.conflicts + " \u9879"
        );
      this.lastError = "";
      this.failuresShown.clear();
      if (state.conflicts.size > before)
        new import_obsidian13.Notice(state.conflicts.size + " \u4E2A\u6587\u4EF6\u9700\u8981\u5904\u7406\uFF0C\u8BF7\u67E5\u770B\u540C\u6B65\u72B6\u6001");
    } catch (error) {
      if (id !== this.session) return;
      for (const p of dirty) this.changed.add(p);
      if (error instanceof Paused) {
        this.status = error.message;
        return;
      }
      if (error instanceof Timeout) policy.timeout();
      else if (!policy.offline) policy.failures = 0;
      if (error instanceof AuthError) policy.auth = true;
      if (error instanceof RetryAfter) policy.retryAt = error.until;
      const reason = error instanceof Error ? error.message : "\u540C\u6B65\u5931\u8D25";
      this.warn(
        (state.conflicts.size > before ? state.conflicts.size + " \u4E2A\u6587\u4EF6\u9700\u8981\u5904\u7406 \xB7 " : "") + (policy.offline ? "\u8FDE\u7EED\u4E24\u6B21\u8D85\u65F6\uFF0C\u5DF2\u79BB\u7EBF\u4F7F\u7528" + (error instanceof Timeout ? " \xB7 " + error.message : "") : reason),
        reason
      );
    } finally {
      this.screen.stop();
      if (id === this.session) {
        this.app.saveLocalStorage("daily-folio-queue-" + c.binding, [
          ...this.changed
        ]);
        this.busy = false;
        this.paint();
      }
    }
  }
};

// src/main.ts
var defaults3 = {
  city: null,
  autoWeather: true,
  coverFolder: "file/daily-cover",
  sections: [],
  aliases: [],
  folder: "daily",
  dateFormat: defaultDateFormat,
  sourceReviewed: false,
  theme: "mist",
  startup: false,
  nativeEditor: false,
  template: "",
  legacyBlank: null,
  prompt: "",
  focus: false
};
var DailyFolio = class extends import_obsidian14.Plugin {
  constructor() {
    super(...arguments);
    this.opts = { ...defaults3 };
    this.legacy = new LegacyTemplate(this);
    this.weather = new Weather(weatherRequest);
    this.stopped = false;
    this.writing = /* @__PURE__ */ new Set();
  }
  async onload() {
    this.sync = new SyncController(this);
    const saved = this.app.loadLocalStorage("daily-folio-settings");
    this.opts = {
      ...defaults3,
      ...saved,
      sourceReviewed: saved?.sourceReviewed ?? !!saved
    };
    this.legacy.prepare(saved?.legacyBlank);
    let source;
    try {
      source = new JournalSource(this.opts.folder, this.opts.dateFormat);
    } catch {
      this.opts.folder = defaults3.folder;
      this.opts.dateFormat = defaults3.dateFormat;
      source = new JournalSource(this.opts.folder, this.opts.dateFormat);
    }
    this.registerView(TYPE, (l) => new Folio(l, this));
    this.addRibbonIcon("calendar-heart", "\u6253\u5F00\u62FE\u65E5", () => void this.open());
    this.addCommand({
      id: "open",
      name: "\u6253\u5F00\u62FE\u65E5",
      callback: () => void this.open()
    });
    this.addCommand({
      id: "month",
      name: "\u6253\u5F00\u62FE\u65E5\u6708\u89C8",
      callback: () => void this.open().then((v) => v?.openMonth())
    });
    this.addCommand({
      id: "today",
      name: "\u5199\u4ECA\u5929",
      callback: () => void this.open().then((v) => v?.writeToday())
    });
    this.addCommand({
      id: "history",
      name: "\u90A3\u5E74\u4ECA\u65E5",
      callback: () => void this.open().then((v) => v?.history(day()))
    });
    this.addSettingTab(new Settings(this.app, this));
    this.catalog = new Catalog(
      this.app,
      source,
      () => this.refresh(),
      this.opts.sections
    );
    const vault = this.app.vault;
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      this.legacy.start();
      void this.catalog.start();
      for (const event of ["create", "modify", "delete"]) {
        const callback = (f) => {
          this.legacy.changed(f.path, f instanceof import_obsidian14.TFolder);
          this.catalog.change(f.path, event === "delete");
        };
        this.registerEvent(vault.on(event, callback));
      }
      this.registerEvent(
        vault.on("rename", (f, old) => {
          this.legacy.changed(old, f instanceof import_obsidian14.TFolder);
          this.legacy.changed(f.path, f instanceof import_obsidian14.TFolder);
          if (f instanceof import_obsidian14.TFolder) {
            this.reset();
            return;
          }
          this.catalog.change(old, true);
          this.catalog.change(f.path);
        })
      );
      this.sync.start();
      if (this.opts.startup) void this.open();
    });
    let today = day(), lastWeatherSlot = weatherSlot();
    this.registerInterval(
      window.setInterval(() => {
        const slot = weatherSlot();
        if (today !== day() || this.opts.city && slot !== lastWeatherSlot) {
          lastWeatherSlot = slot;
          today = day();
          this.refresh();
        }
      }, 6e4)
    );
  }
  reset() {
    this.catalog?.close();
    this.catalog = new Catalog(
      this.app,
      new JournalSource(this.opts.folder, this.opts.dateFormat),
      () => this.refresh(),
      this.opts.sections
    );
    void this.catalog.start();
  }
  path(d) {
    return this.catalog.source.path(d);
  }
  configureSource(detect = false, onApply) {
    this.sourceModal?.close();
    this.sourceModal = openSourcePreview(this, detect, onApply);
  }
  previewSourceOnce() {
    if (this.opts.sourceReviewed) return;
    this.opts.sourceReviewed = true;
    this.save();
    this.configureSource(true);
  }
  applySource(source, templatePath) {
    const changed = source.folder !== this.opts.folder || source.format !== this.opts.dateFormat;
    this.opts.folder = source.folder;
    this.opts.dateFormat = source.format;
    this.legacy.revoke();
    this.opts.template = templatePath;
    this.opts.sourceReviewed = true;
    this.save();
    if (changed) this.reset();
  }
  configureSections(onTemplateChange) {
    const m = new import_obsidian14.Modal(this.app);
    m.setTitle("\u65E5\u8BB0\u6A21\u677F");
    m.contentEl.createEl("p", {
      text: "\u7559\u7A7A\u76F4\u63A5\u7F16\u8F91\u6B63\u6587\u3002\u6BCF\u884C\u4E00\u4E2A\u4E8C\u7EA7\u6807\u9898\uFF0C\u652F\u6301\u666E\u901A\u6587\u5B57\u3001\u8868\u60C5\u548C [[\u53CC\u94FE]]\u3002\u53EF\u589E\u5220\u6216\u8C03\u6574\u987A\u5E8F\u3002\u4EC5\u5F71\u54CD\u8BC6\u522B\u548C\u65B0\u65E5\u8BB0\uFF0C\u4E0D\u6279\u91CF\u6539\u5199\u65E7\u6587\u4EF6\u3002"
    });
    const input = m.contentEl.createEl("textarea", { cls: "df-config" });
    input.setAttribute("aria-label", "\u65E5\u8BB0\u680F\u76EE");
    input.value = this.opts.sections.join("\n");
    m.contentEl.createEl("p", {
      text: "\u65E7\u6807\u9898\u6BCF\u884C\u4E00\u6761\uFF0C\u4F8B\u5982\u300C\u968F\u60F3 = \u6BCF\u65E5\u788E\u788E\u5FF5\u300D\u3002\u7528\u4E8E\u641C\u7D22\u548C\u7B5B\u9009\u3002"
    });
    const aliases = m.contentEl.createEl("textarea", {
      cls: "df-config df-aliases",
      attr: { "aria-label": "\u65E7\u6807\u9898\u522B\u540D" }
    });
    aliases.value = this.opts.aliases.map(([name, alias]) => name + " = " + alias).join("\n");
    m.contentEl.createEl("h4", { text: "\u6A21\u677F\u6587\u4EF6\uFF08\u9009\u62E9\u540E\u7ACB\u5373\u4FDD\u5B58\uFF09" });
    templateControls(m.contentEl.createDiv(), this, onTemplateChange);
    const save = m.contentEl.createEl("button", {
      text: "\u4FDD\u5B58\u6A21\u677F",
      cls: "mod-cta"
    });
    save.onclick = () => {
      try {
        const list = sectionsOf(input.value);
        const mapping = aliasesOf(aliases.value, list);
        this.opts.sections = list;
        this.opts.aliases = mapping;
        this.save();
        this.reset();
        m.close();
      } catch (e) {
        new import_obsidian14.Notice(String(e));
      }
    };
    m.open();
  }
  save() {
    this.app.saveLocalStorage("daily-folio-settings", this.opts);
    this.refresh();
  }
  refresh() {
    if (this.stopped || this.redraw !== void 0) return;
    this.redraw = window.setTimeout(() => {
      this.redraw = void 0;
      for (const leaf of this.app.workspace.getLeavesOfType(TYPE))
        if (leaf.view instanceof Folio) leaf.view.update();
    }, 110);
  }
  async open() {
    const w = this.app.workspace;
    const leaf = w.getLeavesOfType(TYPE)[0] || w.getLeaf("tab");
    if (leaf.getViewState().type !== TYPE)
      await leaf.setViewState({ type: TYPE, active: true });
    await w.revealLeaf(leaf);
    if (leaf.view instanceof Folio) return leaf.view;
  }
  async finishTodo(d, todo) {
    const path = this.catalog.paths.get(d);
    const row = this.catalog.rows.get(d);
    const vault = this.app.vault;
    const file = path && vault.getAbstractFileByPath(path);
    if (!path || !(file instanceof import_obsidian14.TFile) || !row?.todos.includes(todo))
      throw Error("\u5F85\u529E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      await vault.process(file, (raw) => {
        if (row !== this.catalog.rows.get(d) || file.path !== path)
          throw Error("\u65E5\u8BB0\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
        const api2 = tasksApi(this.app);
        if (api2?.executeToggleTaskDoneCommand)
          return completeTodo(
            raw,
            todo,
            (line) => api2.executeToggleTaskDoneCommand(line, path)
          );
        if (/🔁|🏁\s*delete|(?:\[|\()(?:repeat|onCompletion)::/i.test(todo.text))
          throw Error("\u8BF7\u542F\u7528 Tasks \u63D2\u4EF6\u6765\u5904\u7406\u91CD\u590D\u89C4\u5219\u6216\u5B8C\u6210\u540E\u64CD\u4F5C");
        return completeTodo(raw, todo);
      });
      this.catalog.change(path);
    } finally {
      this.writing.delete(path);
    }
  }
  draftCover(d) {
    const path = this.app.loadLocalStorage(
      "daily-folio-cover:" + this.path(d)
    );
    return typeof path === "string" ? path : "";
  }
  async setCover(d, folder, base, image, expectedPath) {
    const v = this.app.vault;
    if (!valid(d) || folder !== this.opts.folder)
      throw Error("\u65E5\u8BB0\u76EE\u5F55\u6216\u65E5\u671F\u5DF2\u53D8\u5316");
    if (image && (!imagePath(image) || !(v.getAbstractFileByPath(image) instanceof import_obsidian14.TFile)))
      throw Error("\u627E\u4E0D\u5230\u5E93\u5185\u56FE\u7247");
    const path = this.path(d);
    if (expectedPath !== void 0 && expectedPath !== path)
      throw Error("\u65E5\u8BB0\u6765\u6E90\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u5C01\u9762");
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const file = v.getAbstractFileByPath(path);
      if (!file && base === null) {
        this.app.saveLocalStorage("daily-folio-cover:" + path, image || null);
        this.refresh();
        return;
      }
      if (!(file instanceof import_obsidian14.TFile) || base === null)
        throw Error("\u6587\u4EF6\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9");
      await v.process(file, (raw) => {
        if (this.path(d) !== path || raw !== base)
          throw Error("\u65E5\u8BB0\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u5C01\u9762");
        return withCover(raw, image);
      });
      this.catalog.change(path);
    } finally {
      this.writing.delete(path);
    }
  }
  async recordWeather(d, path, raw) {
    const city = this.opts.city;
    const allowed = () => !this.stopped && this.opts.autoWeather && this.opts.city === city && day() === d && this.path(d) === path && !this.sync.state.conflicts.has(path);
    if (!city || !allowed() || savedWeather(raw)) return;
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian14.TFile)) return;
    const now = await this.weather.current(city);
    if (!allowed() || file.path !== path || this.writing.has(path)) return;
    await this.app.fileManager.processFrontMatter(
      file,
      (data) => {
        if (!allowed() || file.path !== path || data.weather != null && data.weather !== "")
          throw Error("\u8DF3\u8FC7\u5929\u6C14\u8BB0\u5F55");
        data.weather = weatherSummary(city, now);
      }
    );
    this.catalog.change(path);
  }
  async write(d, i, text, folder, base, replace2 = false, expectedPath) {
    if (!valid(d) || !text.trim() || folder !== this.opts.folder)
      throw Error("\u8BF7\u68C0\u67E5\u65E5\u671F\u3001\u76EE\u5F55\u548C\u5185\u5BB9");
    const path = this.path(d);
    const { sections: sections2, template: templatePath } = this.opts;
    const check = () => {
      if (this.stopped || this.path(d) !== path || expectedPath !== void 0 && expectedPath !== path || sections2 !== this.opts.sections || templatePath !== this.opts.template)
        throw Error("\u65E5\u8BB0\u6765\u6E90\u6216\u6A21\u677F\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
    };
    check();
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const v = this.app.vault;
      const f = v.getAbstractFileByPath(path);
      let written = "";
      if (f instanceof import_obsidian14.TFile) {
        await v.process(f, (raw) => {
          check();
          if (raw !== base)
            throw Error("\u539F\u6587\u5DF2\u53D8\u5316\u3002\u8349\u7A3F\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u5148\u6838\u5BF9\u539F\u6587\u518D\u91CD\u65B0\u6253\u5F00\u8349\u7A3F\u3002");
          return written = replace2 ? replacePart(raw, i, text, sections2) : append(raw, i, text, sections2);
        });
      } else {
        if (f || base !== null) throw Error("\u6587\u4EF6\u72B6\u6001\u5DF2\u6539\u53D8\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
        const raw = templatePath ? await readTemplate(this, templatePath, d, true) : template(builtinFor(sections2), d);
        check();
        written = raw === null ? append("", 0, text, []) : append(raw, i, text, sections2);
        const cover = this.draftCover(d);
        if (cover) written = withCover(written, cover);
        let parent = "";
        for (const part of path.split("/").slice(0, -1)) {
          parent = parent ? parent + "/" + part : part;
          if (v.getAbstractFileByPath(parent)) continue;
          try {
            await v.createFolder(parent);
          } catch (error) {
            if (!(v.getAbstractFileByPath(parent) instanceof import_obsidian14.TFolder))
              throw error;
          }
          check();
        }
        if (raw === null) {
          const current = v.getAbstractFileByPath(templatePath);
          if (!(current instanceof import_obsidian14.TFile) || !this.legacy.allows(current))
            throw Error("\u6A21\u677F\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u4FDD\u5B58");
        }
        await v.create(path, written);
        if (raw === null)
          new import_obsidian14.Notice("\u65E5\u8BB0\u5DF2\u4FDD\u5B58\u3002\u65E7\u6A21\u677F\u4E3A\u7A7A\uFF0C\u672C\u6B21\u4EC5\u5199\u5165\u6B63\u6587\u3002");
        if (cover) this.app.saveLocalStorage("daily-folio-cover:" + path, null);
      }
      this.catalog.change(path);
      void this.recordWeather(d, path, written).catch(() => {
      });
    } finally {
      this.writing.delete(path);
    }
  }
  onunload() {
    this.stopped = true;
    this.legacy.close();
    this.sourceModal?.close();
    this.catalog.close();
    window.clearTimeout(this.redraw);
    this.sync.unload();
  }
};
var Settings = class extends import_obsidian14.PluginSettingTab {
  constructor(app, p) {
    super(app, p);
    this.p = p;
  }
  // Obsidian before 1.13 renders the same definitions manually.
  display() {
    const c = this.containerEl;
    c.empty();
    for (const group of this.getSettingDefinitions()) {
      new import_obsidian14.Setting(c).setName(group.heading).setHeading();
      for (const row of group.items) {
        const setting = new import_obsidian14.Setting(c).setName(row.name);
        if (row.desc) setting.setDesc(row.desc);
        row.render(setting);
      }
    }
  }
  getSettingDefinitions() {
    const p = this.p;
    const mobile = p.sync.mobile;
    let templateHost;
    const updateTemplate = () => {
      if (templateHost) templateControls(templateHost, p);
    };
    const journal2 = [];
    const groups = [
      { type: "group", heading: "\u65E5\u8BB0\u4E0E\u5916\u89C2", items: journal2 }
    ];
    journal2.push({
      name: "\u542F\u52A8\u65F6\u6253\u5F00\u62FE\u65E5",
      desc: mobile ? "" : "\u53EA\u6253\u5F00\u89C6\u56FE\uFF0C\u4E0D\u521B\u5EFA\u6587\u4EF6",
      render: (setting) => {
        setting.addToggle(
          (t) => t.setValue(p.opts.startup).onChange((v) => {
            p.opts.startup = v;
            p.save();
          })
        );
      }
    });
    journal2.push({
      name: "\u4F7F\u7528\u539F\u751F\u7F16\u8F91\u5668",
      desc: mobile ? "\u5728 Obsidian \u4E2D\u7F16\u8F91\u5DF2\u6709\u65E5\u8BB0" : "\u70B9\u5DF2\u6709\u65E5\u8BB0\u7684\u680F\u76EE\u65F6\uFF0C\u5728 Obsidian \u7F16\u8F91\u5668\u4E2D\u6253\u5F00\u539F\u6587\u3002\u672A\u521B\u5EFA\u7684\u65E5\u8BB0\u3001\u7F3A\u5C11\u7684\u680F\u76EE\u548C\u672C\u673A\u8349\u7A3F\u4ECD\u5728\u62FE\u65E5\u5185\u7F16\u8F91\u3002",
      render: (setting) => {
        setting.addToggle(
          (t) => t.setValue(p.opts.nativeEditor).onChange((v) => {
            p.opts.nativeEditor = v;
            p.save();
          })
        );
      }
    });
    journal2.push({
      name: "\u4E3B\u9898",
      desc: "",
      render: (setting) => {
        setting.addDropdown(
          (t) => t.addOptions(themes).setValue(p.opts.theme).onChange((v) => {
            p.opts.theme = v;
            p.save();
          })
        );
      }
    });
    journal2.push({
      name: "\u65E5\u8BB0\u6A21\u677F",
      desc: mobile ? "" : "\u7BA1\u7406\u6807\u9898\u3001\u987A\u5E8F\u4E0E\u65B0\u65E5\u8BB0\u6A21\u677F",
      render: (setting) => {
        setting.addButton(
          (b) => b.setButtonText(mobile ? "\u7F16\u8F91" : "\u7F16\u8F91\u6A21\u677F").onClick(() => p.configureSections(updateTemplate))
        );
      }
    });
    journal2.push({
      name: "\u65E5\u8BB0\u6765\u6E90",
      desc: mobile ? "" : "\u9884\u89C8\u5339\u914D\u7684\u65E5\u8BB0\uFF0C\u8BBE\u7F6E\u76EE\u5F55\u548C\u65E5\u671F\u683C\u5F0F",
      render: (setting) => {
        setting.addButton(
          (b) => b.setButtonText(mobile ? "\u8BBE\u7F6E" : "\u9884\u89C8\u4E0E\u8BBE\u7F6E").onClick(() => p.configureSource(false, updateTemplate))
        );
      }
    });
    journal2.push({
      name: "\u6A21\u677F\u6587\u4EF6",
      render: (setting) => {
        setting.settingEl.addClass("df-template-setting");
        templateHost = setting.controlEl.createDiv();
        updateTemplate();
      }
    });
    journal2.push({
      name: "\u5199\u4F5C\u63D0\u793A",
      desc: mobile ? "" : "\u4EC5\u5728\u5199\u4F5C\u65F6\u663E\u793A",
      render: (setting) => {
        setting.settingEl.addClass("df-prompt-setting");
        setting.addText(
          (t) => t.setValue(p.opts.prompt).onChange((v) => {
            p.opts.prompt = v;
            p.save();
          })
        );
      }
    });
    journal2.push({
      name: "\u5929\u6C14",
      desc: mobile ? "" : "\u65E5\u8BB0\u4E2D\u5DF2\u6709\u7684 weather \u4F1A\u76F4\u63A5\u663E\u793A\u3002\u9009\u62E9\u57CE\u5E02\u540E\u53EF\u67E5\u770B\u5B9E\u65F6\u5929\u6C14\u3002",
      render: (setting) => {
        setting.addButton((b) => {
          const update = () => b.setButtonText(p.opts.city?.name || "\u9009\u62E9\u57CE\u5E02");
          update();
          b.onClick(() => {
            weatherSettings(p, update);
          });
        });
      }
    });
    journal2.push(
      {
        name: "\u81EA\u52A8\u8BB0\u5F55\u5929\u6C14",
        desc: "\u9009\u62E9\u57CE\u5E02\u540E\uFF0C\u5728\u62FE\u65E5\u4FDD\u5B58\u4ECA\u65E5\u65E5\u8BB0\u65F6\u81EA\u52A8\u586B\u5199\u7A7A\u767D\u7684 weather \u5C5E\u6027\u3002\u57CE\u5E02\u548C\u5929\u6C14\u4F1A\u968F\u65E5\u8BB0\u540C\u6B65\u3002",
        render: (setting) => {
          setting.addToggle(
            (t) => t.setValue(p.opts.autoWeather).onChange((value) => {
              p.opts.autoWeather = value;
              p.save();
            })
          );
        }
      },
      {
        name: "\u9898\u56FE\u4FDD\u5B58\u76EE\u5F55",
        desc: "\u65B0\u4E0A\u4F20\u6216\u7C98\u8D34\u7684\u5C01\u9762\u4FDD\u5B58\u5728\u6B64\u5E93\u5185\u76EE\u5F55\u3002\u7559\u7A7A\u6062\u590D\u9ED8\u8BA4\uFF0C\u5DF2\u6709\u56FE\u7247\u4FDD\u6301\u539F\u4F4D\u3002",
        render: (setting) => {
          setting.addText(
            (t) => t.setPlaceholder(defaults3.coverFolder).setValue(p.opts.coverFolder).onChange((value) => {
              p.opts.coverFolder = value.trim() || defaults3.coverFolder;
              p.save();
            })
          );
        }
      }
    );
    groups.push({
      type: "group",
      heading: "GitHub \u540C\u6B65",
      items: [
        {
          name: "\u542F\u7528 GitHub \u540C\u6B65",
          desc: mobile ? "\u786E\u8BA4\u914D\u7F6E\u540E\u540C\u6B65\u6574\u4E2A\u7B14\u8BB0\u5E93" : "\u4F7F\u7528\u81EA\u5DF1\u7684\u4ED3\u5E93\u540C\u6B65\u6574\u4E2A\u7B14\u8BB0\u5E93\uFF0C\u5B8C\u6210\u914D\u7F6E\u5E76\u786E\u8BA4\u540E\u751F\u6548",
          render: (setting) => p.sync.renderSetting(setting)
        }
      ]
    });
    return groups;
  }
};
