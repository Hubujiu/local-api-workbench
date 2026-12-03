import { uiHTML } from "./workbench-language.js";
import { asapAlgorithms } from "./asap-auth-model.js";
import { jwtAlgorithms } from "./jwt-auth-model.js";
import { authTypes } from "./auth-model.js";
import { debugAuthChoice, debugAuthChoices } from "./debug-auth-choice.js";
export { authTypes } from "./auth-model.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

import {
  fields,
  secret,
  hints,
  httpMethodLabels,
  httpRequestMethodLabels,
  commonHTTPFields,
  authNotes,
} from "./auth-field-model.js";
const options = (list, selected) =>
  list
    .map(
      (value) =>
        `<option ${value === selected ? "selected" : ""}>${esc(value)}</option>`,
    )
    .join("");
export function httpAuthPane(auth, inherit = true) {
  return (
    uiHTML('<section class="http-auth-pane" aria-label="请求认证">') +
    authPanel(auth, { standaloneHTTP: true }) +
    '<label class="http-auth-inheritance"><input id="inherit-auth" type="checkbox" ' +
    (inherit !== false ? "checked" : "") +
    ">接口未设置具体认证时，继承项目/目录认证；取消勾选则明确不使用共享认证。</label></section>"
  );
}
function httpRequestAuthField(type, key, auth) {
  if (type === "apiKey" && key === "in") {
    const current = auth.in ?? "header";
    const headerUnavailable = auth.queryEncoding !== undefined;
    return (
      uiHTML(
        '<label for="http-auth-api-key-location">添加位置</label><select id="http-auth-api-key-location" data-auth="in">',
      ) +
      (!["header", "query"].includes(current)
        ? '<option selected disabled value="' +
          esc(current) +
          '">已有位置（保留）</option>'
        : "") +
      '<option value="header"' +
      (current === "header" ? " selected" : "") +
      (headerUnavailable ? " disabled" : "") +
      '>Header</option><option value="query"' +
      (current === "query" ? " selected" : "") +
      ">Query Params</option></select>"
    );
  }
  const field = commonHTTPFields[type]?.[key];
  if (!field) return "";
  const [label, placeholder, inputType] = field;
  const id = `http-auth-${type === "apiKey" ? "api-key" : type}-${key}`;
  return `<label for="${id}">${label}</label><input id="${id}" data-auth="${key}" value="${esc(auth[key])}" type="${inputType}" placeholder="${placeholder}" autocomplete="off">`;
}

export function httpRequestAuthPane(request, view = "debug") {
  return uiHTML`<section class="http-auth-pane http-request-auth-pane http-${view === "design" ? "design" : "debug"}-auth-pane" aria-label="请求认证">${authPanel(
    request.auth,
    {
      standaloneHTTP: true,
      httpRequest: request,
    },
  )}${request.authSnapshot === true ? uiHTML('<p class="muted" id="http-debug-auth-closure">此请求的认证已固定，不能继承父级。</p>') : ""}</section>`;
}

export function authPanel(
  auth = {},
  { acquire = true, shared = false, standaloneHTTP = false, httpRequest } = {},
) {
  const authID = shared
    ? (shared === true ? "shared" : shared) + "-auth"
    : "auth";
  const attribute = "data-" + authID;
  const type = auth.type || "none";
  let html =
    (standaloneHTTP
      ? uiHTML(
          '<div class="form-grid"><label for="auth-type">类型</label><select id="',
        )
      : uiHTML('<div class="form-grid"><label>认证类型</label><select id="')) +
    (authID + "-type") +
    '"' +
    (httpRequest
      ? ' data-debug-auth-choice title="切换类型会在当前接口保留临时草稿；只保存当前类型，重载或切换项目后丢弃未启用草稿。"' +
        (httpRequest.authSnapshot === true
          ? ' aria-describedby="http-debug-auth-closure"'
          : "")
      : "") +
    ">" +
    (httpRequest
      ? debugAuthChoices
          .map(
            (value) =>
              `<option value="${esc(value)}"${debugAuthChoice(httpRequest) === value ? " selected" : ""}${value === "inherit" && httpRequest.authSnapshot === true ? " disabled" : ""}>${esc(httpRequestMethodLabels[value])}</option>`,
          )
          .join("")
      : standaloneHTTP
        ? authTypes
            .map(
              (value) =>
                `<option value="${esc(value)}" ${type === value ? "selected" : ""}>${esc(httpMethodLabels[value])}</option>`,
            )
            .join("")
        : options(authTypes, type)) +
    "</select>";
  if (type === "asap")
    html +=
      uiHTML("<label>ASAP算法</label><select ") +
      attribute +
      '="alg">' +
      options(asapAlgorithms, auth.alg || "RS256") +
      "</select>";
  if (type === "jwt")
    html +=
      uiHTML("<label>JWT算法</label><select ") +
      attribute +
      '="algorithm">' +
      options(jwtAlgorithms, auth.algorithm || "HS256") +
      uiHTML("</select><label>发送位置</label><select ") +
      attribute +
      '="addTokenTo">' +
      options(["header", "queryParam"], auth.addTokenTo || "header") +
      uiHTML("</select><label>Secret为Base64</label><select ") +
      attribute +
      '="isSecretBase64Encoded">' +
      options(["false", "true"], String(auth.isSecretBase64Encoded ?? false)) +
      "</select>";
  if (type === "hawk")
    html +=
      uiHTML("<label>Hawk算法</label><select ") +
      attribute +
      '="algorithm">' +
      options(["sha256", "sha1"], auth.algorithm || "sha256") +
      uiHTML("</select><label>请求体Hash</label><select ") +
      attribute +
      '="payloadHash">' +
      options(["enabled", "disabled"], auth.payloadHash || "enabled") +
      "</select>";
  if (type === "oauth1")
    html +=
      uiHTML("<label>签名算法</label><select ") +
      attribute +
      '="signatureMethod">' +
      options(
        ["HMAC-SHA1", "HMAC-SHA256", "RSA-SHA1"],
        auth.signatureMethod || "HMAC-SHA1",
      ) +
      "</select>";
  if (type === "oauth2")
    html +=
      uiHTML("<label>授权方式</label><select ") +
      attribute +
      '="grantType">' +
      options(
        ["client_credentials", "authorization_code", "refresh_token"],
        auth.grantType || "client_credentials",
      ) +
      "</select>";
  html +=
    (fields[type] || [])
      .map(
        (key) =>
          (httpRequest && httpRequestAuthField(type, key, auth)) ||
          ((type === "jwt" && ["secret", "payload", "header"].includes(key)) ||
          (type === "asap" && key === "claims")
            ? `<label>${esc(key === "secret" ? "Secret / PEM私钥" : key)}</label><textarea ${attribute}="${key}" rows="3" autocomplete="off" spellcheck="false">${esc(auth[key] ?? (key === "secret" ? "" : "{}"))}</textarea>`
            : key === "privateKey"
              ? `<label>privateKey (${type === "asap" ? "RSA / EC" : "RSA"} PEM)</label><textarea ${attribute}="privateKey" rows="4" autocomplete="off" spellcheck="false" placeholder="${type === "asap" ? "未加密PEM或{{变量}}，不读取文件路径" : "仅RSA-SHA1；直接粘贴PEM或{{变量}}，不读取文件路径"}">${esc(auth[key])}</textarea>`
              : standaloneHTTP && type === "bearer" && key === "token"
                ? uiHTML`<label for="http-auth-bearer-token">Token</label><input id="http-auth-bearer-token" data-auth="token" value="${esc(auth.token)}" type="password" placeholder="Token（支持变量）" autocomplete="off">`
                : `<label>${key === "ttlSeconds" ? "有效期（秒）" : key}</label><input ${attribute}="${key}" value="${esc(auth[key] ?? (type === "jwt" ? { headerPrefix: "Bearer", queryParamKey: "token" }[key] : type === "asap" && key === "ttlSeconds" ? "60" : ""))}" type="${secret.has(key) || (type === "hawk" && key === "key") ? "password" : "text"}" placeholder="${esc(hints[key] || "支持 {{变量}}")}">`),
      )
      .join("") + "</div>";
  if (type === "jwt") html += '<p class="notice">' + authNotes.jwt + "</p>";
  if (type === "asap")
    html += uiHTML('<p class="notice">' + authNotes.asap + "</p>");
  if (type === "ntlm")
    html += uiHTML('<div class="notice">' + authNotes.ntlm + "</div>");

  if (type === "oauth2") {
    if (acquire)
      html += uiHTML(
        '<p><button id="oauth-get" class="primary">获取令牌</button></p>',
      );
    html += acquire
      ? uiHTML('<div class="notice">' + authNotes.oauth2 + "</div>")
      : uiHTML(
          '<div class="notice">步骤快照使用明确填写的令牌，不自动启动授权跳转。</div>',
        );
  }
  if (type === "oauth1" && acquire)
    html += uiHTML(
      '<p><button id="oauth1-get" class="primary">OAuth1 授权（OOB/PIN）</button></p>',
    );
  if (type === "oauth1")
    html += '<p class="notice">' + authNotes.oauth1 + "</p>";
  if (type === "aws")
    html += uiHTML('<p class="notice">' + authNotes.aws + "</p>");
  if (type === "edgegrid")
    html += uiHTML('<p class="notice">' + authNotes.edgegrid + "</p>");
  if (type === "hawk")
    html += uiHTML('<p class="notice">' + authNotes.hawk + "</p>");
  return html;
}
