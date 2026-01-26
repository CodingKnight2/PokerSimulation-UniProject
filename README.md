# Poker simulation
this app creates a local server on http:127.0.0.1:8080 which runs a simulation of a poker game with functionality for players to be added, bet, fold and save their data
*note: this does not support multiplayer functionality*

## API docs
### GET state
will return the game state stored in the server.

### POST fold
When the server receives a api/fold request the server will fold the current player's turn.
It then updates the winner as the person who folded may have been the previous winner and checks how many people remain in the game as if only one player remain then they win
in this case instead of reponding with the updated gamestate it responds with the message of who won and how much. An update for reset is required in this case using api/state.
There is no information needed in the request but the function is POST to allow further functionality/authentication in the future.
ERROR IN FOLD FOR CASE WHERE ALL BUT ONE PLAYER FOLD


### POST bet


