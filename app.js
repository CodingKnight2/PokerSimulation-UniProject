
const crypto = require("crypto")
const express = require("express")
const app = express()

const fs = require("fs")
const players_file = require("./players.json")

app.use(express.static("public"))
app.use(express.json())



//load player data from players.json
const players_data = JSON.parse(fs.readFileSync("players.json", 'utf8'))
//reset the current information for all players (cannot have in-game information upon load_in)
for (player_id in players_data){
    players_data[player_id].current_information =
    {
                    table_id: null,
                    current_bet: 0,
                    bet: 0,
                    folded: false,
                    hand: [],
                    hand_name: "",
            }
}

const save_players = function(){
    fs.writeFileSync("players.json", JSON.stringify(players_data, null, 4), 'utf8')
}



let join_queue = []

const game_logic = function(table_id){

    // initialisation of deck and game values
    const gameState = fullGame[table_id]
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
        gameState.winning_hand = {player_id:[], hand_level: 0, highest_cards: [], hand_display: ""}
        gameState.phase = 0
        gameState.community_cards = []
        gameState.turn = 0
        gameState.current_bet = 5 // blind to start
        gameState.pot = 0
        
        // add any players in join queue
        for (queue_player of join_queue){
            add_player(queue_player.player_id, table_id)
            join_queue.shift()
        }
        // (re)generate and shuffle the deck for a fresh state
        generate_deck();
        shuffle();
        for (active_player of gameState.table.filter(player => player.player_id != null)){
            const player = players_data[active_player.player_id].current_information
            player.hand = [deck.pop(), deck.pop()]
            player.folded = false
            player.bet = 0
        }

        // save player data to players.json 
        save_players()
    }
    reset()



    const next_turn = function(){
            gameState.turn += 1
            const table = gameState.table // array of players at table

            while ((gameState.turn < table.length)){
                if (!(table[gameState.turn].player_id)){
                    // skip empty seats
                    gameState.turn += 1
                } else if(players_data[table[gameState.turn].player_id].current_information.folded) {
                    // skip folded players 
                    gameState.turn += 1
                } else {
                    break
                }
            }
            

            // cycle round when last player reached
            if (gameState.turn == table.length){
                gameState.turn = 0
                if (gameState.current_bet == 0){
                    // table has checked round
                    deal_next_card()
                    return
                }
                for (let i = 0; i < table.length; i++) {
                    //only check present players
                    if ((table[i].player_id === null) || (players_data[table[i].player_id].current_information.folded)){
                        continue
                    }
                    // check if any active players have not matched current bet
                    if  (players_data[table[i].player_id].current_information.current_bet < parseInt(gameState.current_bet) || gameState.current_bet == 0){
                        return
                    }
                }
                deal_next_card()
                return
        }
    } 
    const find_winner = function(){
        for (let i = 0; i < gameState.table.length; i++){
            
            if (gameState.table[i].player_id === null){
                continue
            }
            const player = players_data[gameState.table[i].player_id]
            
            if (player.current_information.folded){
                continue
            }
            let player_hand = evaluate(player.id)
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
                        gameState.winning_hand.player_id.push(player_hand.player_id)
                        gameState.winning_hand.hand_display += " (tie)"
                    }
                }
            }
        }
    }
    
    const deal_next_card = function(){
        gameState.phase += 1
        gameState.turn = 0
        gameState.current_bet = 0
        shuffle()
        // reset current player bets for this round
        let active_players = gameState.table.filter(x => x.player_id != null && (!players_data[x.player_id].current_information.folded)) // filters inactive/folded seats
        

        for (seat of active_players) { 
                players_data[seat.player_id].current_information.current_bet = 0
        }
        
        if (gameState.phase == 1){
                //flop
                gameState.community_cards.push(deck.pop())
                gameState.community_cards.push(deck.pop())
                gameState.community_cards.push(deck.pop())
        } else if (gameState.phase == 4){
                // reset for new game
                win()
                return
        }else{
                //turn or river
                gameState.community_cards.push(deck.pop())
        }
        for (seat of active_players) {
                players_data[seat.player_id].current_information.hand_name = evaluate(seat.player_id).hand_display
        }
        find_winner()
        //skip inactive players
        let cur_id = gameState.table[gameState.turn].player_id
        while ((cur_id === null) || (players_data[cur_id].current_information.folded)){
            gameState.turn += 1
        }
        return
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

    const Flush = function(suitCount, player_id) {
        for (let i = 0; i < 4; i++){
            if (suitCount[i] >= 5){
                // return highest cards in flush
                all_cards = players_data[player_id].current_information.hand.concat(gameState.community_cards)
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


    const evaluate = function(player_id){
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
        
        
        count_card(players_data[player_id].current_information.hand)
        count_card(gameState.community_cards)

        let straight = Straight(rankCount)
        let flush = Flush(suitCount, player_id)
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

        let hand_stats = {  player_id: [player_id],
                            hand_level: hand_level,
                            highest_cards: highest_cards,
                            hand_display: hand_rank
                        }

        return hand_stats
    }

    const win = function(){ // returns json object to send to client
        find_winner()
        let win_list = gameState.winning_hand.player_id
        // can have multiple winners in case of tie
        let winnings = Math.floor(gameState.pot / win_list.length)
        console.log(winnings)
        for (winner of win_list){
            players_data[winner].chips += winnings
            players_data[winner].lifetime_information.total_chips_won += winnings
            players_data[winner].lifetime_information.total_wins += 1
        }
        let win_str = ""
        for (i = 0; i < win_list.length; i++){
            if (!(i == win_list.length - 1)) {
                win_str += players_data[win_list[i]].name + ", "
            } else {
                win_str += players_data[win_list[i]].name
            }
        }

        // add to lifetime stats
        for (player of gameState.table.filter(player => player.player_id != null)){
            players_data[player.player_id].lifetime_information.total_hands_played += 1 // store num of hands played
            console.log(players_data[player.player_id].current_information.bet)
            players_data[player.player_id].lifetime_information.total_chips_won -= players_data[player.player_id].current_information.bet // store chips lost
        }
        save_players()
        reset()
        return {message: "Player(s) " + win_str + " have won a total of " + winnings + " chips"}
    }
    return {
        next_turn,
        find_winner,
        reset,
        win
    }
}


const create_player = function(name, chips = 1000){
    const id = crypto.randomUUID()
    let player = {
            id : id, 
            name: name,
            chips: chips,
            current_information: {
                    table_id: null,
                    current_bet: 0,
                    bet: 0,
                    folded: false,
                    hand: [],
                    hand_name: "",
            },
            lifetime_information: {
                    total_hands_played: 0,
                    total_wins: 0,
                    total_chips_won: 0,
            }
        }
    players_data[id] = player
    return id
}
const add_player = function(player_id, table_id = null){ // adds a player to a table automatically
    if (!(player_id in players_data)){
        throw new Error("Player ID " + player_id + " not found in players_data")
    } else {
        if (table_id){
            // if table id is provided
            let seat = fullGame[table_id].table.find(s => s.player_id === null)
            if (seat){
                console.log("Open seat found. Assigning " + player_id + " to " + table_id)
                seat.player_id = player_id
                players_data[player_id].current_information.table_id = table_id
                return
            } else {
                throw new Error("No available spaces in table: " + table_id)
            }
        } else {
            // assign to first available table
            for (const table_id in fullGame){
                let seat = fullGame[table_id].table.find(s => s.player_id === null)
                if (seat){
                    console.log("Open seat found. Assigning " + player_id + " to " + table_id)
                    seat.player_id = player_id
                    players_data[player_id].current_information.table_id = table_id
                    return
                }
                
            }
            if (players_data[player_id].current_information.table_id == null) throw new Error("all tables are full")
        }
    }
}
const create_gameState = function(id){
    let gameState = {
        winning_hand:{player_id: [""], hand_level: 0, highest_cards: [], hand_display: "No winner currently"},
        turn: 0, // index of player whose turn it is
        phase: 0, //0: pre-flop, 1: flop, 2: turn, 3: river
        current_bet: 0,
        pot: 0,
        table_id: id,
        table: [{seat: 0, player_id: null},
                {seat: 1, player_id: null},
                {seat: 2, player_id: null},
                {seat: 3, player_id: null},
            ],
        community_cards: []
    }
    return gameState
}

const gameEngines = {

}


const fullGame = {

}

// initialise tables
let num_tables = 3
for (let i = 0; i < num_tables; i++){
    let id = "table_" + i.toString()
    fullGame[id] = create_gameState(id)
    gameEngines[id] = game_logic(id)
}
    
// initialise some players
for (let i = 0; i < 2; i++){
    let player = Object.keys(players_data)[i]
    add_player(player)
}

// initailise values using reset()
for (game_id in gameEngines){
    gameEngines[game_id].reset()
}


app.post("/api/tables/:table_id/fold", function(req, res){
    const table_id = req.params.table_id
    if (!(table_id in fullGame)){
        return res.status(400).json({error:"No table with table id: "+ table_id})
    }
    const gameState = fullGame[table_id]
    const engine = gameEngines[table_id]

    let cur_player = players_data[gameState.table[gameState.turn].player_id]
    cur_player.current_information.folded = true

    // check winner didnt fold
    gameState.winning_hand = {player_id:"", hand_level: 0, highest_cards: [], hand_display: "No winner currently"}
    engine.find_winner()
    
    // checks if only 1 player remains (that player wins)
    active_players = gameState.table.filter(x => x.player_id != null && !players_data[x.player_id].current_information.folded)
    if (active_players.length == 1){
        // WIN since only one player left
        res.status(200).json(engine.win())
        return
    }
    engine.next_turn()
    res.status(200).json()
})
app.post("/api/tables/:table_id/bet/", function(req,res){
    const table_id = req.params.table_id
    if (!(table_id in fullGame)){
        return res.status(400).json({error:"No table with table id: "+ table_id})
    }

    const gameState = fullGame[table_id]
    const engine = gameEngines[table_id]

    // get player thats currently betting
    const player_id = gameState.table[gameState.turn].player_id
    const player = players_data[player_id] 
    let amount = req.body.amount

    if (amount < gameState.current_bet){
            // if desired bet is less than current bet, return error
            res.status(400).json({error: "Bet amount must be at least current bet of " + gameState.current_bet})
    } else{
            // if bet is valid, update game state
            // ensure player cannot bet more chips than they have i.e all-in
            if (amount > player.chips){
                    amount = player.chips
            }
            
            // deduct chips from player and add to pot
            player.chips -= amount
            player.current_information.current_bet = parseInt(amount)
            player.current_information.bet += parseInt(amount)

            if (amount > gameState.current_bet){
                    gameState.current_bet = parseInt(amount)
            }
            
            gameState.pot += parseInt(amount)
            player.bet += parseInt(amount)
            // go to next player's turn
            engine.next_turn()
            res.json()
    }
})      

app.post("/api/players/delete_player", function(req, res){
    const id = req.body.id
    if (id in players_data){
        delete players_data[id]
        res.status(200).json({status: id + " deleted from playerbase"})
    } else {
        res.status(400).json({error: "Invalid id given to delete player"})
    }
})

app.post("/api/players/create_player", function(req, res){
    const name = req.body.name
    for (const player in players_data){
        if (players_data[player].name == name){
            return res.status(400).json({error: "Name already taken. Please choose a different name"})
        }
    }
    
    if (name != null && name.length >=3){
        const id = create_player(name)
        res.status(201).json({status: "Player created", id: id})
        save_players()
        return
    } else {
        return res.status(400).json({error: "Invalid name given to create player. "})
    }
})

app.get("/api/players/list", function(req, res){
    res.status(200).json(players_data)
})

app.get("/api/tables/list", function(req, res){ //lists id
    
    let tables_id = []
    for (const table in fullGame){
        tables_id.push(table)
    }
    res.status(200).json(tables_id)
})

app.get("/api/tables/:table_id/players", function(req, res){
    const table_id = req.params.table_id
    if (table_id in fullGame){
        let players_in_table = []
        for (const player of fullGame[table_id].table){
            // null players will still be send
            // if (player.player_id !== null){
                players_in_table.push(players_data[player.player_id])
            // }
        }
        res.status(200).json(players_in_table)
    } else {
        return res.status(400).json({error: "No table with table id: " + table_id})
    }
})

app.get("/api/tables/:table_id", function(req, res){
    const table_id = req.params.table_id
    if (table_id in fullGame){
        res.status(200).json(fullGame[table_id])
    } else {
        return res.status(400).json({error: "No table with table id: " + table_id})
    }
})

app.post("/api/tables/:table_id/add_player", function(req,res){
    let table_id = req.params.table_id
    let player_id = null
    // takes both player_id or name
    if (req.body.name){
        // find id for given name
        for (const id in players_data){   
            if (players_data[id].name == req.body.name){
                player_id = players_data[id].id
            }
        }
    } else {
        player_id = req.body.id
    }
    console.log("ADDING PLAYER ID: "+player_id)
    

    // check table_id is valid
    if (!(table_id in fullGame)){
        return res.status(400).json({error: "No table with table id: " + table_id})
    }
    //check id is valid
    if (!(player_id in players_data)){
        return res.status(400).json({error: "Player id does not exist"})
    }
    
    let player = players_data[player_id]
    
    // check player is not already in game
    if (player.current_information.table_id !== null){ 
        return res.status(400).json({error: "Player " + player.name + " is already in a game"})
    }
    
    // check table is not full
    const seat = fullGame[table_id].table.find(s => s.player_id === null)
    if (!seat){
        return res.status(400).json({error: "Table id: " + table_id + " has no available seats"})
    }
    
    // can't add player mid hand
    if (fullGame[table_id].table.filter(x => x.player_id !== null).length < 2){
        // less than 2 people in lobby - ignore join queue just start lobby
        add_player(player_id, table_id)
        gameEngines[table_id].reset()
    } else {
        join_queue.push({table_id, player_id})
    }

    player.current_information.table_id = table_id
    res.status(200).json({status: "Player " + player.name + " added to join queue"})
})

app.get("/api/players/get", function(req, res){
    if (!(req.body.id in players_data)){
        res.status(400).json({error: "Player id not found"})
    }
    res.status(200).json(players_data[req.body.id])
})



module.exports = app;