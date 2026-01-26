
const express = require("express")
const app = express()

const fs = require("fs")
const { isArrayBuffer } = require("util/types")
const players_file = require("./players.json")

app.use(express.static("public"))
app.use(express.json())



//load player data from players.json
// stored in format {"player1": chips, "player2": chips, ...}
const players_data = JSON.parse(fs.readFileSync("players.json"), 'utf8', (err) => {
    if (err) {
        console.log("Error reading players.json:", err);
        return;
    }
    return data;
})

let join_queue = []


app.post("/api/add_player", function(req,res){
        let name = req.body.name
        //check name is valid
        if (!name || name.trim() === ""){
            res.status(400).json({error: "Player name cannot be empty"})
            return
        }
        
        // check player is not already in game
        for (let i = 0; i < gameState.players.length; i++){
            if (gameState.players[i].name == name){
                res.status(400).json({error: "Player " + name + " is already in the game"})
                return
            }
        }

        // can't add player mid hand
        join_queue.push(name)
        res.status(201).json({status: "Player " + name + " added to join queue"})
})


app.post("/api/fold", function(req, res){
        let player_index = gameState.turn
        gameState.players[player_index].folded = true
    
        // check winner didnt fold
        gameState.winning_hand = {player_index:[-1], hand_level: 0, highest_cards: [], hand_display: "No winner currently"}
        find_winner()
        

        // checks if only 1 player remains (that player wins)
        active_count = 0
        for (i = 0; i < gameState.players.length; i++){
                if (!gameState.players[i].folded){
                        active_count += 1
                }
        }
        if (active_count == 1){
                const winner = gameState.players.find(player => !player.folded)
                winner.chips += gameState.pot
                // DISPLAY WINNER AND FINISH THAT HAND
                res.status(200).json({message: "Player " + winner.name + " wins the pot of " + gameState.pot + " chips as all other players have folded."})
                reset()
                return
        }



        next_turn()
        res.status(200).json(gameState)
})
app.post("/api/bet", function(req,res){
        let player_index = gameState.turn
        let amount = req.body.amount
        if (amount < gameState.current_bet){
                // if desired bet is less than current bet, return error
                res.status(400).json({error: "Bet amount must be at least current bet of " + gameState.current_bet})
        } else{
                // if bet is valid, update game state
                // ensure player cannot bet more chips than they have i.e all-in
                if (amount > gameState.players[player_index].chips){
                        amount = gameState.players[player_index].chips
                }
                
                // deduct chips from player and add to pot
                gameState.players[player_index].chips -= amount
                gameState.players[player_index].current_bet = amount
                
                if (amount > gameState.current_bet){
                        gameState.current_bet = amount
                }
                
                gameState.pot += parseInt(amount)
                gameState.players[player_index].bet =gameState.players[player_index].bet + parseInt(amount)
                // go to next player's turn
                next_turn()
                res.json(gameState)
        }
})      

app.post("/api/deal", function(req,res){
        deal_next_card()
        res.json(gameState)
})


const next_turn = function(){
        gameState.turn += 1
        let first_player = true

        //skip folded players
        while (gameState.players.length > gameState.turn && gameState.players[gameState.turn].folded){
                gameState.turn += 1
        }
        // cycle round when last player reached
        if (gameState.turn == gameState.players.length){
                gameState.turn = 0
                first_player = false
        }
        
        for (let i = 0; i < gameState.players.length; i++) {
            if (!gameState.players[i].folded){
                // first player folding should not end betting round
                if (first_player){
                    first_player = false
                }
                if (first_player && current_bet == 0){
                    return
                }

                // check if any active players have not matched current bet
                if  (gameState.players[i].current_bet < gameState.current_bet){
                    return
                }
            }
            
        }
        deal_next_card()
}

// Global deck array used by generate_deck() and shuffle()
let deck = [];

const generate_deck = function(){
    const suits = ["♠", "♥", "♦", "♣"];
    const ranks = ["2","3","4","5","6","7","8","9","T","J","Q","K","A"]
    deck = []
    for (let i = 0; i < 4; i++){
        for (let j = 0; j < 13; j++){
            deck.push([suits[i], ranks[j]]);
        }
    }
    return
}
const shuffle = function(){
    let temp = []
    for (let i = 0; i < deck.length; i++){
        let j=Math.floor((Math.random()*deck.length));
        if (i != j){
            temp = deck[i]
            deck[i] = deck[j]
            deck[j] = temp
        }
    }
    return
}
const reset = function(){
    gameState.winning_hand = {player_index:0, hand_level: 0, highest_cards: [], hand_display: ""}
    gameState.phase = 0
    gameState.community_cards = []
    gameState.turn = 0
    gameState.current_bet = 5 // blind to start
    gameState.pot = 0
    
    // add any players in join queue
    for (queue_player of join_queue){
        add_player(queue_player)
        join_queue.shift()
    }
    // (re)generate and shuffle the deck for a fresh state
    generate_deck();
    shuffle();
    for (let i = 0; i < gameState.players.length; i++){
        gameState.players[i].hand = [deck.pop(), deck.pop()]
        gameState.players[i].folded = false
        gameState.players[i].bet = 0
    }

    

    // save player chips to players.json 
    // WARNING CAN CAUSE DATA LOSS IF PLAYER DISCONNECTS MID-HAND
    for (players of gameState.players){
        players_data[players.name] = players.chips
    }
    save_players()
}

const deal_next_card = function(){
        gameState.phase += 1
        gameState.turn = 0
        gameState.current_bet = 0
        shuffle()
        // reset current player bets for this round
        for (let i = 0; i < gameState.players.length; i++){
                gameState.players[i].current_bet = 0
        }
        
        if (gameState.phase == 1){
                //flop
                gameState.community_cards.push(deck.pop())
                gameState.community_cards.push(deck.pop())
                gameState.community_cards.push(deck.pop())
        } else if (gameState.phase == 4){
                // reset for new game
                find_winner()
                if (!Array.isArray(gameState.winning_hand.player_index)){
                    gameState.players[gameState.winning_hand.player_index].chips += gameState.pot
                }
                else{
                    // split pot
                    for (let winner_index of gameState.winning_hand.player_index){
                        gameState.players[winner_index].chips += floor(gameState.pot / gameState.winning_hand.player_index.length) 
                        }   
                }
                
                
                reset()
        }else{
                //turn or river
                gameState.community_cards.push(deck.pop())
        }
        for (let i = 0; i < gameState.players.length; i++) {
                gameState.players[i].hand_name = evaluate(i).hand_display
        }
        find_winner()
        //skip folded players
        while (gameState.players.length > gameState.turn && gameState.players[gameState.turn].folded){
                gameState.turn += 1
        }
}



const Straight = function(rankCount){
    let run = 0
    //ace can be 1 or 13
    if (rankCount[12]){
        run = 1
    }
    for (let i = 0; i < 13; i++){
        if (rankCount[i] != 0){
            run += 1
        }else{
            if (run >= 5){
                //returns the highest card in the straight
                return i-1
            }
            run = 0
        }
        
    }
    //10-A straight
    if (run >= 5){
        return 12
    }
    return -1
}
const Flush = function(suitCount, player_index) {
    for (let i = 0; i < 4; i++){
        if (suitCount[i] >= 5){
            // return highest cards in flush
            all_cards = gameState.players[player_index].hand.concat(gameState.community_cards)
            let rank_in_flush = []
            for (let j = 0; j < all_cards.length; j++){
                if (all_cards[j][0] == ["♠", "♥", "♦", "♣"][i]){
                    switch(all_cards[j][1]){
                        case 'J':
                            rank_in_flush.push(9)
                            break
                        case 'Q':
                            rank_in_flush.push(10)
                            break
                        case 'K':
                            rank_in_flush.push(11) 
                            break
                        case 'A':
                            rank_in_flush.push(12)
                            break
                        default:
                            rank_in_flush.push(all_cards[j][1]-2)
                }
            }
            return rank_in_flush.sort().reverse().slice(0,5) //return top 5 cards of flush
        }
    }
}
    return -1
}
const Pairs = function(rankCount) {
    let pairs = []
    for (let i = 12; i > 0; i--){
        if(rankCount[i] >= 2){
            pairs.push(i)
        }
    }
    return pairs
}
const Trips = function(rankCount){
    for (let i = 12; i > 0; i--){
        if(rankCount[i] >= 3){
            return i
        }
    } 
}
const Quads = function(rankCount){
    for (let i = 12; i >0; i--){
        if(rankCount[i] >= 4){
            return i
        }
    } 
}


const evaluate = function(player_index){
    // counts the number of [2, 3, 4, 5, 6, 7, 8, 9, T, J, Q, K, A]
    let rankCount = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    // counts the number of ["♠", "♥", "♦", "♣"];
    let suitCount = [0, 0, 0, 0]
    const count_card = function(hand){
        for (let i = 0; i < hand.length; i++){    
            let card =  hand[i]
            switch(card[1]){
                case 'J':
                    rankCount[9] += 1
                    break
                case 'Q':
                    rankCount[10] += 1
                    break
                case 'K':
                    rankCount[11] += 1
                    break
                case 'A':
                    rankCount[12] += 1
                    break
                default:
                    rankCount[card[1]-2] += 1
            }
            switch(card[0]){
                case '♠':
                    suitCount[0] = suitCount[0] + 1
                    break
                case '♥':
                    suitCount[1] = suitCount[1] + 1
                    break
                case '♦':
                    suitCount[2] = suitCount[2] + 1
                    break
                case '♣':
                    suitCount[3] = suitCount[3] + 1
                    break
                default:
                    console.error("Error in suit counting")
                }
            }
        }
    
    
    count_card(gameState.players[player_index].hand)
    count_card(gameState.community_cards)

    let straight = Straight(rankCount)
    let flush = Flush(suitCount, player_index)
    let pairs = Pairs(rankCount)
    let trips = Trips(rankCount)
    let quads = Quads(rankCount)
        
    
    let hand_level = 0
    let hand_rank = ""
    let highest_cards = []

    //must add 2 to all rank indices to get actual card rank
    if (straight == 12 && flush != -1){
        hand_level = 10
        highest_cards = [12] // tiebreaker not needed for royal flush
        hand_rank = "Royal Flush" // logic simplified for simplicity - can detect if straight and flush exist seperately rather than straight flush
    } else if(straight != -1 && flush != -1){
        hand_level = 9
        highest_cards = [straight] // tiebreaker is highest card in straight flush
        hand_rank = "Straight Flush (" + (straight+ 2) + " high)" // logic simplified for simplicity - can detect if straight and flush exist seperately rather than straight flush
    } else if (quads){
        hand_level = 8
        highest_cards = [quads] // impossible for two quads to exist in one hand - tiebreaker not needed
        hand_rank = "Four of a Kind (" + (quads+ 2) + ")"
    } else if (trips && (pairs.length >= 2)){
        hand_level = 7
        if (pairs[0] == trips){
                pairs.shift()
        }
        highest_cards = [trips, pairs[0]]
        hand_rank = "Full House (" + (trips + 2) + "s over " + (pairs[0]+ 2) + ")"
    } else if (flush != -1) {
        hand_level = 6
        highest_cards = flush
        hand_rank = "Flush" + flush.toString()
    } else if (straight != -1){
        hand_level = 5
        highest_cards = [straight] // tiebreaker is highest card in straight
        hand_rank = "Straight ("  + (straight+ 2) + " high)"
    } else if (trips){
        highest_cards.push(trips)
        rankCount[trips] -= 3 //remove trips from rank count to determine highest remaining cards
        highest_cards.push(rankCount.lastIndexOf(1)) // add highest remaining card
        rankCount[rankCount.lastIndexOf(1)] -= 1 // remove highest remaining card to find next highest
        highest_cards.push(rankCount.lastIndexOf(1))
        hand_level = 4
        hand_rank = "Three of a Kind (" + (trips+ 2) + ")"
    } else if (pairs.length >= 2){
        rankCount[pairs[0]] -= 2 //remove first pair from rank count to determine highest remaining cards
        rankCount[pairs[1]] -= 2 //remove second pair from rank count to determine highest remaining cards
        highest_cards.push(pairs[0])
        highest_cards.push(pairs[1])
        highest_cards.push(rankCount.lastIndexOf(1)) // add highest remaining card
        hand_level = 3
        hand_rank = "Two Pair (" + (pairs[0]+2) +" and "+ (pairs[1]+2) + ")"
    } else if (pairs.length == 1){
        rankCount[pairs[0]] -= 2 //remove pair from rank count to determine highest remaining cards
        highest_cards.push(pairs[0])
        for (let i = 0; i < 3; i++){
            highest_cards.push(rankCount.lastIndexOf(1)) // add highest remaining card
            rankCount[rankCount.lastIndexOf(1)] -= 1 // remove highest remaining card to find next highest
        }
        hand_level = 2
        hand_rank = "One Pair (" + (pairs[0] + 2) + ")"
    } else{
        for (let i = 0; i < 5; i++){
            highest_cards.push(rankCount.lastIndexOf(1)) // add highest remaining card
            rankCount[rankCount.lastIndexOf(1)] -= 1 // remove highest remaining card to find next highest
        }
        hand_level = 1
        hand_rank = "High Card (" + (highest_cards[0] + 2)+ ")"
    }

    let hand_stats = {  player_index: player_index,
                        hand_level: hand_level,
                        highest_cards: highest_cards,
                        hand_display: hand_rank
                    }

    return hand_stats
}

const find_winner = function(){
    for (let i = 0; i < gameState.players.length; i++){
        if (!gameState.players[i].folded){ // folded players cannot win
            let player_hand = evaluate(i)
            if (player_hand.hand_level > gameState.winning_hand.hand_level){
                gameState.winning_hand = player_hand
            }
            else if (player_hand.hand_level == gameState.winning_hand.hand_level){
                // tiebreaker using highest cards
                let h= 0 // h is used to check if all highest cards are the same
                for ( let j = 0; j < player_hand.highest_cards.length; j++){
                    
                    h=j
                        if (player_hand.highest_cards[j] > gameState.winning_hand.highest_cards[j]){ // challenger wins
                            gameState.winning_hand = player_hand
                            break
                        }
                        else if (player_hand.highest_cards[j] < gameState.winning_hand.highest_cards[j]){ // current winner wins
                            break
                        }
                    
                    if (h == player_hand.highest_cards.length){
                        // split pot
                        gameState.winning_hand = player_hand
                        gameState.winning_hand.player_index.push(player_hand.player_index)
                        gameState.winning_hand.hand_display += " (tie)"
                    }
                }
            }
        }
    }
}

const save_players = function(){
    fs.writeFileSync("players.json", JSON.stringify(players_data), 'utf8', (err) => {
        if (err) {
            console.log("Error writing to players.json:", err);
        }
    })
}

const add_player = function(name){
        if (!(name in players_data)){
            chips = 1000 //default starting chips
            players_data[name] = chips
        } else {
                chips = players_data[name]
        }
        let player = {
                name: name,
                chips: chips,
                current_bet: 0,
                bet: 0,
                hand: [],
                folded: false,
                best_hand: {},
                hand_name: "",
        }
        gameState.players.push(player)
}



let gameState = {
        winning_hand:{player_index:[-1], hand_level: 0, highest_cards: [], hand_display: "No winner currently"},
        turn: 0, // player turn index
        phase: 0, //0: pre-flop, 1: flop, 2: turn, 3: river
        current_bet: 0,
        pot: 0,
        players: [],
        community_cards: []
}

add_player("Player 1")
add_player("Player 2")
add_player("Player 3")
reset()
app.get("/api/state", function(req, res){
        find_winner()
        res.json(gameState)
})

module.exports = app;