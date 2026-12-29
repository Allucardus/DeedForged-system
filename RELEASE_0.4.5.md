# Deedforged 0.4.5 — chat and GM recipient test build

## Messenger

Token Controls → Private messenger. Choose **GM only** to clear the other selections and select the other GM accounts. A GM who is the only GM in the world will see the shortcut disabled and an explanation; their own name remains excluded. Individual recipients and multiple selections are still supported. The sender automatically retains a history copy. As before, message content is encrypted for the selected users who know the selected language, the sender, and all GM accounts; selected users without the language see the mask. No new plaintext fallback is introduced. Secure browser keys are required (HTTPS or localhost). If a GM or other readable recipient lacks a key, have that person open the messenger once on their browser. Recipient indicators show whether the public key is registered.

## Portraits

- Default on. Settings → Configure Settings → Deedforged: Chat portraits, Chat portrait image, Chat portrait size, Player-colored portrait border, and Show player name beside character.
- IC and roll cards use permitted token artwork first by default; actor artwork and player avatar are fallbacks. OOC prefers the player avatar. A missing image tries the next safe local image and then initials. An individually installed Chat Portrait module takes precedence so the system does not add another portrait.
- The built-in implementation uses Foundry's per-message HTML hook and does not modify sidebar navigation, the chat input, chat activation or global events. It supports both a native message header and custom message cards. Existing messages may need a reload for settings changes.
- Plain chat with a currently controlled, owned token uses that token as speaker. Explicit OOC, whisper and roll commands remain native.
- Hidden tokens, blind roll content that a user cannot see, private messages outside the audience and remote image URLs are not decorated with unauthorized images.
- No third-party module source or art was copied. The publicly documented Chat Portrait feature list was used as functional inspiration only.

## Verify in Foundry 14.371

1. Stop Foundry and back up the system folder and world. Replace the system folder with the 0.4.5 archive. Confirm the version.
2. Test right-side Actors, Items, Journals, Scenes and Settings, with the standalone dice window both closed and open.
3. Sign in as a player with a configured GM account. Open the messenger under Token Controls and click GM only. Check that no player or sender is selected. Open the messenger from the GM browser to register its key before sending. Send a test, then try two ordinary recipients, replies and an unfamiliar language. The GM-only shortcut is intentionally disabled when the sender is the only GM.
4. Select an NPC token as GM and send plain chat; check speaker name and artwork. Try explicit /ooc chat, character rolls, whispers and a hidden token as a player. Change portrait settings; reload if needed.
5. Re-enable optional modules one by one and retest. The standalone dice window remains on the left toolbar. No inline chat-dice interface is reintroduced.

## Verification and limitations

All 102 automated Node tests passed, including native LevelDB compendium tests and six new chat/messenger contract tests. The optional Chromium DOM integration test is included but could not run on this host because its Chromium binary was absent. No licensed live Foundry instance was available here; actual 14.371 behavior, player/GM key exchange and module compatibility still need the above playtest. No rule or PDF changes. This private build is based on 0.4.4, which the user reported working in a fresh world. No GitHub writes.
