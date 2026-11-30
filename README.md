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

Open **http://localhost:3000 in Google Chrome**, select **Start listening** and allow the microphone. Select **Open the big screen** (`/board`) for a live board.

- Built-in voice input normally needs internet access, because the browser's speech service does the recognition.
- Browsers allow the microphone only on `localhost` or HTTPS.
- If port 3000 is busy, copy `.env.example` to `.env` and change `PORT`.
- Without Docker (Node.js 22 or newer): run `npm start`. There is nothing to install.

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

## How mistakes are caught

- **Nothing is saved without a clear "Yes"** after the read-back. BidVoice ignores anything it heard before the read-back ended.
- **The sale is compared with the highest bid.** If the price or buyer is different, BidVoice asks. "Yes" alone does not answer that question.
- **Some bids are not counted:** those from people who are not on the buyer list, those that are not higher than the current bid, and those below the starting price. A very large jump must be said twice.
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
| Bids, sale checks, corrections and bills | `public/auction.js` |
| Listening, speaking and their order | `public/voice.js` |
| Screens, records and voice check | `public/app.js`, `public/view.js`, `public/board.js` |
| Server, live updates and storage | `server.js` |
| Pitch deck | `docs/BidVoice-pitch-deck.pdf` |

The app uses rules and has no AI model or package dependencies. Data is saved in one JSON file in a Docker volume.

## Testing so far

Run the automated tests with `npm test`. They cover bids, recognition mistakes, sale checks, early "Yes" answers, corrections, bills, live updates and restarts. Some use text that Chrome's real speech recognition wrote for our recordings, such as "300 and 20" for 320. The GitHub workflow is set up to run these tests, start the app with Docker Compose, save a sale and check that it survives a restart.

**Real speech recognition, with a computer voice:** we played generated audio into Chrome's real speech recognition. The microphone was blocked. An early version relied on words such as "Lot" and "Sold", which Chrome often misheard, and it did not join split prices. We changed the suggested wording and the rules after that test. In a short test of the new version:
- 3 of 3 auctions were finished.
- The first read-back was right in all 3, but one closing line had to be repeated.
- 10 of 12 bids were recorded.

This test used one computer voice, quiet audio, and names and wording chosen using that same voice. It is too small to show accuracy, and it **does not show how well the app understands people**. Longer test runs stopped before giving any results, so they are not counted.

The full app, including the Flow text box and Teach my voice, was also tested in Chrome with **simulated** speech recognition and dictated text. The real Wispr Flow app was not used in that test.

**Voice check** in the app runs 10 short practice auctions with your own voice, using Chrome or Wispr Flow. It reports:
- how often the price and buyer were right at the first read-back
- how many wrong sales were saved
- how many auctions were not finished
- how many bids were recorded correctly

BidVoice has **not been tested in a real market**.

## Privacy and limits

- BidVoice does not record or store audio, but the browser's speech service or Wispr Flow may process it. **Recognised text, names, bids and sales are saved**, unencrypted, until they are deleted in the app.
- This is a single-auction prototype **with no login**. Anyone who can open it can view, change or delete its data. Use made-up names, and do not put it on a public server.
- It works in English with one auctioneer. Real markets would need local languages, better microphones and tests in noisy conditions.
- Names that sound alike can be mixed up. **Setup** warns about some similar names.
- The charges are examples. Real fees depend on each market's rules. BidVoice does not give tax or legal advice.
- Records show what BidVoice heard and what the auctioneer confirmed. They **cannot prove that a sale was fair**, include bids nobody said aloud, or detect every kind of cheating.
- Real use would need market permission, people's consent, secure accounts, backups, and a legal review that includes existing patents.

Built with help from Claude Code.
