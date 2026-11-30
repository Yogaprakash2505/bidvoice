# BidVoice

**Run a spoken auction. Get checked sale records and bills.** BidVoice listens as the auctioneer speaks, shows bids live, and checks each sale before saving it.

Theme: **Livelihoods and small business** · Scaler × Wispr Flow, Build for Bharat, Round 2

## The idea

In many produce markets, goods are sold by open spoken auction. BidVoice keeps the spoken auction and adds a digital record. After each sale, the auctioneer checks a spoken summary and says "Yes". BidVoice then creates a farmer's statement, a buyer's bill and an auction record.

## Run it

You need Docker with Docker Compose. No API keys or `.env` file are needed.

```bash
docker compose up --build
```

Open **http://localhost:3000 in Google Chrome**, read the market story or go straight to **Add auction** or **Live**. Select **Start listening** and allow the microphone. Select **Open the big screen** (`/board`) for a live board.

- Built-in voice input normally needs internet access, because the browser's speech service does the recognition.
- Browsers allow the microphone only on `localhost` or HTTPS.
- If port 3000 is busy, change the first `3000` in `"3000:3000"` in `docker-compose.yml`.
- Without Docker (Node.js 22 or newer): run `npm start`. There is nothing to install.

## Add auctions

Use **Add auction** to enter any product, the farmer, quantity, unit and starting price. You can prepare up to 100 auctions. Select **Start** when you are ready, then call the bids by voice. You can edit or delete an auction before it starts. Only one lot can be open at a time. The **Live** page shows the next auction. You can also introduce an item by voice without adding it first. This does not use up an auction in the list.

When you save an auction, its product and farmer are added to the names BidVoice listens for. Twelve common products have pictures and translations in all six languages. Other products use a plain box picture, and you can add their names in other languages. These translations need to be checked by fluent speakers.

## Try this

First, go to **Setup** and select **Teach my voice**. Say each name three times, and BidVoice learns how Chrome writes it in your voice. Check the new spellings before you continue.

Use a close microphone. Speak clear English, and pause briefly between bids.

| Say | What happens |
|---|---|
| "Next item. Lakshmi, tomatoes, 40 boxes, starting price 300 rupees." | Opens a lot |
| "320 rupees, Kumar." Pause. "350 rupees, Priya." Pause. "380 rupees, Kumar." | Updates the price and highest bidder |
| "Winner is Kumar, 350 rupees." | Points out that the highest bid was ₹380. Nothing is saved |
| "The price is 380 rupees." | Reads the corrected sale back |
| "Yes, save it." | Saves the sale and creates the records |
| "How much did Lakshmi's tomatoes sell for?" | Answers from the saved record |

You can also say "Undo", "No sale" or "Cancel sale". "Lot 12" and "Sold to Kumar" work too, but Chrome misheard them more often in our tests. The sample buyers are Kumar, Priya, David and Vikram.

**Using Wispr Flow:** click the text box and dictate. Dictated text is sent automatically. You can also use Flow for the voice check.

## Languages

Choose **English, Tamil, Hindi, Malayalam, Telugu or Kannada** at the top of the page. BidVoice listens in that language. **What can I say?**, **Teach my voice** and **Voice check** show lines to say in it. The main sale checks and replies are translated. Buttons, board labels, records and some less common messages stay in English.

Every language uses the same auction rules. They understand the suggested phrases, digits and common spoken numbers, such as "तीन सौ बीस" for 320. They do not cover every dialect, word ending or joined number word. Unknown words are not guessed. Tamil, Hindi, Malayalam, Telugu and Kannada have been tested **only with text, not real speech**. Their wording still needs to be checked by fluent speakers.

Replies are spoken only if the browser has a voice for that language. Otherwise, read the reply and wait for "Listening".

## How mistakes are caught

- **Nothing is saved without a clear "Yes"** after the read-back. BidVoice ignores anything it heard before the read-back ended.
- **The sale is compared with the highest bid.** If the price or buyer is different, BidVoice asks. "Yes" alone does not answer that question.
- **Some bids are not counted:** those from people who are not on the buyer list, those that are not higher than the current bid, and those below the starting price. A very large jump must be said twice.
- **Names are not guessed from similar words.** "Coomar" can match Kumar because it has the same sound, but "comma" cannot. A name can also match a spelling you have taught. If the name is unclear, BidVoice keeps the price for 8 seconds so you can say just the name.
- **The auction record shows Chrome's first guess** if BidVoice used a different one.
- **Asking for a price is not a bid.** For example, "Do I hear 400?" is ignored.
- **Missing details are asked for.** Totals are calculated in code, not by AI.
- **Differences stay visible.** If the confirmed sale is different from the highest bid BidVoice heard, the record says so. Corrections and bids that were not counted are also recorded.
- **The microphone stays closed while BidVoice speaks**, and text entered during that time is ignored.
- **Chrome's other guesses are used carefully.** They can add something missing, such as a name, but cannot change the numbers or names in Chrome's first guess. They are never used while a sale is being checked, so they cannot turn an unclear answer into a "Yes".

## How it works

```
browser speech recognition ─┐
                            ├─> auction rules ─> live board ─> sale check ─> spoken read-back ─> "Yes" ─> records
Wispr Flow or typing ───────┘
```

While someone is still speaking, the auction screen shows what it thinks it is hearing in marigold. A bid counts only when the recognised text is final. The big screen shows only counted bids.

| Part | File |
|---|---|
| Numbers, names and common recognition mistakes | `public/words.js` |
| Words and numbers in six languages | `public/languages.js` |
| Replies in six languages | `public/replies.js` |
| Bids, sale checks, corrections and bills | `public/auction.js` |
| Preparing, editing and starting auctions | `public/plan.js` |
| Listening, speaking and their order | `public/voice.js` |
| Original pictures and icons, drawn for this project | `public/img/` |
| Layouts for desktop, tablet and phone | `public/style.css` |
| Screens, records and voice check | `public/app.js`, `public/view.js`, `public/board.js` |
| Server, live updates and storage | `server.js` |
| Pitch deck | `docs/BidVoice-pitch-deck.pdf` |

The app uses rules and has no AI model or package dependencies. Data is saved in one JSON file in a Docker volume.

## Testing so far

Run the automated tests with `npm test`. They cover bids, adding auctions, recognition mistakes, sale checks, early "Yes" answers, corrections, bills, live updates and restarts. Some use text that Chrome's real speech recognition wrote for our recordings, such as "300 and 20" for 320. The GitHub workflow is set up to run these tests, start the app with Docker Compose, save a sale and check that it survives a restart.

**Real Chrome speech recognition, English, computer voices:** we played generated audio into Chrome's real speech recognition. The microphone was blocked. We tested 8 bids at 2 speeds with 2 voices, so there were 32 tests:

| Speed | Right price and buyer | Not counted | Wrong price or buyer |
|---|---|---|---|
| Normal | 14 of 16 | 2 | 0 |
| Fast | 7 of 16 | 9 | 0 |

With one voice, Chrome returned no text for 7 of the 8 fast bids. These are the results of the second run. In the first run, our test's starting price was too low and it stopped listening too soon, so we fixed both problems and ran all 32 tests again. The first run had 11 of 16 right at normal speed, 5 of 16 at fast speed, and no wrong bids.

Earlier tests led to these changes:
- Chrome often wrote 320 as "300 and 20", so split prices are now joined.
- It often misheard "Lot" and "Sold", so we now suggest "Next item" and "Winner is".
- In one recording, it heard "comma" and an older version matched it to Kumar. Names are now checked more strictly.

This is a small test with quiet computer voices. The names and phrases were chosen partly using the same voices. It **does not show how well the app understands people**, noisy markets or the other languages.

The full app was also tested in Chrome with **simulated** speech recognition and dictated text. This included one full sale in each language. The real Wispr Flow app was not used in that test.

**Voice check** in the app runs 10 short practice auctions with your own voice, using Chrome or Wispr Flow. It reports:
- how often the price and buyer were right at the first read-back
- how many wrong sales were saved
- how many auctions were not finished
- how many bids were recorded correctly

BidVoice has **not been tested in a real market**.

## Privacy and limits

- BidVoice does not record or store audio, but the browser's speech service or Wispr Flow may process it. **Recognised text, names, prepared auctions, bids and sales are saved**, unencrypted, until they are deleted in the app.
- This is a single-auction prototype **with no login**. Anyone who can open it can view, change or delete its data. Use made-up names, and do not put it on a public server.
- It is designed for one auctioneer with a close microphone. English has been tested with real speech recognition only in small tests. The other five languages have not been tested with speech. Fast speech is not reliable yet. Real markets would need tests with local speakers, better microphones and noise.
- Names that sound alike can be mixed up. **Setup** warns about some similar names.
- The charges are examples. Real fees depend on each market's rules. BidVoice does not give tax or legal advice.
- Records show what BidVoice heard and what the auctioneer confirmed. They **cannot prove that a sale was fair**, include bids nobody said aloud, or detect every kind of cheating.
- Real use would need market permission, people's consent, secure accounts, backups, and a legal review that includes existing patents.

Built with help from Claude Code.
