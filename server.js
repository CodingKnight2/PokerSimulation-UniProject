
const express = require("express")
const app = express()

app.use(express.static("public"))
app.use(express.json())

app.listen(8080, function(){
        console.log("Webserver running on http://127.0.0.1:8080")
})




app.post("/api/fold", function(req,res){
        let player_index = gameState.turn
        gameState.players[player_index].folded = true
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
                setTimeout(1000)
                reset()
        }

        next_turn()
        res.json(gameState)
})
app.post("/api/bet", function(req,res){
        let player_index = gameState.turn
        let amount = req.body.amount
        if (amount < gameState.current_bet){
                // if desired bet is less than current bet, return error
                res.status(400).json({error: "Bet must be at least current bet of " + gameState.current_bet})
        } else{
                // if bet is valid, update game state
                // ensure player cannot bet more chips than they have i.e all-in
                if (amount > gameState.players[player_index].chips){
                        amount = gameState.players[player_index].chips
                }
                
                
                gameState.players[player_index].chips -= amount
                if (amount > gameState.current_bet){
                        gameState.current_bet = amount
                }
                gameState.pot += parseInt(amount)
                gameState.players[player_index].bet += amount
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

        while (gameState.players.length > gameState.turn && gameState.players[gameState.turn].folded){
                gameState.turn += 1
        }
        if (gameState.turn == gameState.players.length){
                gameState.turn = 0
                deal_next_card()
        }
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
    gameState.phase = 0
    gameState.communityCards = []
    gameState.turn = 0
    gameState.current_bet = 0
    gameState.pot = 0
    
    // (re)generate and shuffle the deck for a fresh state
    generate_deck();
    shuffle();
    for (let i = 0; i < gameState.players.length; i++){
        gameState.players[i].hand = [deck.pop(), deck.pop()]
        gameState.players[i].folded = false
        gameState.players[i].bet = 0
    }
}

const deal_next_card = function(){
        gameState.phase += 1
        gameState.current_bet = 0
        shuffle()
        
        if (gameState.phase == 1){
                //flop
                gameState.communityCards.push(deck.pop())
                gameState.communityCards.push(deck.pop())
                gameState.communityCards.push(deck.pop())
        } else if (gameState.phase == 4){
                // reset for new game
                reset()
        }else{
                //turn or river
                gameState.communityCards.push(deck.pop())
        }
        for (let i = 0; i < gameState.players.length; i++) {
                gameState.players[i].hand_rank = evaluate(i)
        }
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
const Flush = function(suitCount) {
    for (let i = 0; i < 4; i++){
        if (suitCount[i] >= 5){
            return true
        }
    }
    return false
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
    count_card(gameState.communityCards)

    let straight = Straight(rankCount)
    let flush = Flush(suitCount)
    let pairs = Pairs(rankCount)
    let trips = Trips(rankCount)
    let quads = Quads(rankCount)
    

    //must add 2 to all rank indices to get actual card rank
    if (straight == 12 && flush){
        hand_rank = "Royal Flush" // logic simplified for simplicity - only detects if straight and flush exist seperately
    } else if(straight != -1 && flush){
        hand_rank = "Straight Flush (" + (straight+ 2) + " high)" // logic simplified for simplicity - only detects if straight and flush exist seperately
    } else if (quads){
        hand_rank = "Four of a Kind (" + (quads+ 2) + ")"
    } else if (trips && (pairs.length >= 2)){
        if (pairs[0] == trips){
                pairs.shift()
        }
        hand_rank = "Full House (" + (trips + 2) + "s over " + (pairs[0]+ 2) + ")"
    } else if (flush) {
        hand_rank = "Flush"
    } else if (straight != -1){
        hand_rank = "Straight ("  + (straight+ 2) + " high)"
    } else if (trips){
        hand_rank = "Three of a Kind (" + (trips+ 2) + ")"
    } else if (pairs.length >= 2){
        hand_rank = "Two Pair (" + (pairs[0]+2) +" and "+ (pairs[1]+2) + ")"
    } else if (pairs.length == 1){
        hand_rank = "One Pair (" + (pairs[0] + 2) + ")"
    } else{
        hand_rank = "High Card (" + (rankCount.lastIndexOf(1) + 2)+ ")"
    }
    return hand_rank
}

const add_player = function(name){
        let player = {
                name: name,
                chips: 1000,
                bet: 0,
                hand: [],
                folded: false,
                hand_rank: "",
        }
        gameState.players.push(player)
}

let gameState = {
        turn: 0, // player turn index
        phase: 0, //0: pre-flop, 1: flop, 2: turn, 3: river
        current_bet: 0,
        pot: 0,
        players: [],
        communityCards: []
}

add_player("Player 1")
add_player("Player 2")
add_player("Player 3")
reset()
app.get("/api/state", function(req,res){
        res.json(gameState)
})
