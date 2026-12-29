import {test} from "node:test";
import assert from "node:assert/strict";
import {BOOK_REPO,BOOK_RULES_HTML,externalBook,externalPage,rewriteBookLinks} from "../scripts/book-links.mjs";
test("retired defeat PDF references migrate to universal core without touching unrelated links",()=>{
 const retired="Deedforged_Defeat_and_Recovery.pdf",core="Deedforged_Universal_Core_Rules.pdf";
 const old=BOOK_REPO+retired,next=BOOK_REPO+core;
 assert.equal(externalBook(old),next);
 assert.equal(externalBook("systems/deedforged/assets/rules/"+retired),next);
 assert.equal(rewriteBookLinks(old),next);
 assert.equal(rewriteBookLinks("assets/expansions/books/"+retired),next);
 assert.equal(rewriteBookLinks("https://example.com/"+retired),"https://example.com/"+retired);
 assert.equal(rewriteBookLinks(next),next);
 assert.ok(BOOK_RULES_HTML.includes(next));
 assert.ok(externalPage({type:"pdf",src:old}).text.content.includes(next));
});
