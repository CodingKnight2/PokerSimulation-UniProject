// global variables

let prevPhase = 0
isDisconnected = false
let gameState = {} // stores game state of the table
let players_data = [] // stores each player - initialised at 
let table_list = [] // initialised at DOMContentLoaded
let table_id = null // initialised at DOMContentLoaded 

const getTables = async function(){
    let table_list = await safeFetch("/api/tables/list",{
        method: "GET"})
        .then(res => {
            if (!res.ok){
                alert("Error getting list of tables: " + res.data.error)
                return
            }
            return res.data 
        })
    return table_list
}


const card_spacing = 15; //sizing
const flipCard = function(cardElement){
    cardElement.classList.add("flip")
}

const deal_card = function(card_val, vleft, vtop){
    containerElement = document.getElementById("table")

    //create card/card elements
    const card = document.createElement("div")
    const card_front = document.createElement("div")
    const card_back = document.createElement("div")
    card.classList.add("card")
    card_front.classList.add("card-front")
    card_back.classList.add("card-back")
    card.appendChild(card_front)
    card.appendChild(card_back)
    containerElement.appendChild(card)

    

    
    
    //position card
    card.style.position = "absolute"
    card.style.left = vleft + "vw"
    card.style.top = vtop + "vw"
    
    //create rank text on card
    const rank = document.createElement("p")
    rank.textContent = card_val[1]
    rank.style.position= "absolute"
    rank.style.bottom = "5vw"
    rank.style.left = "5vw" 


    //create suit text on card
    const suit1 = document.createElement("p")
    suit1.textContent = card_val[0]
    suit1.style.position= "absolute"
    suit1.style.top = "-20px"
    const suit2 = document.createElement("p")
    suit2.textContent = card_val[0]
    suit2.style.position= "absolute"
    suit2.style.bottom = "-20px"
    suit2.style.right = "0px"
    //colour card
    if( (card_val[0] === "♥") || (card_val[0] === "♦")){
        card_front.style.color = "red"
    }

    //assemble card
    card_front.appendChild(suit1)
    card_front.appendChild(suit2)
    card_front.appendChild(rank)
    


    // hides real card until animation complete
    card.style.visibility = "hidden"

    //animate draw from deck
    const animationCard = document.createElement("div")
    animationCard.classList.add("dummy-card")
    animationCard.style.position = "absolute"
    animationCard.style.left = "0vw"
    animationCard.style.top = "0vw"
    containerElement.appendChild(animationCard)

    let fps = 100
    let toppos = 0
    let leftpos= 0
    const animate = setInterval(()=>{
            
            const distance = [vtop, vleft]
            if (toppos >= vtop && leftpos >= vleft){
                card.style.visibility = "visible"
                clearInterval(animate)
                setTimeout(() => {
                    animationCard.remove()
                }, 100);
                return                
            }
            
            leftpos = leftpos +(distance[1]/fps)
            toppos = toppos + (distance[0]/fps)
            
            animationCard.style.left = leftpos + "vw"
            animationCard.style.top = toppos + "vw"
            
        }, 500/fps
    )
    
    const flip = setTimeout(() => {
        flipCard(card)
    }, 600);  
}

const updateInfo = function(){
    //update game info
    document.getElementById("table-info").textContent = "Table ID: " + table_id
    
    // is players_data an array of type null? if so pause
    if (players_data.every(x => x === null)){
        console.log("This table is empty...")
        document.getElementById("round-info").textContent = "No one currently in table"
        pauseGame()
        return
    }
    resumeGame()
    document.getElementById("game-info").textContent = "Pot: " + gameState.pot + "  |  Current Bet: " + gameState.current_bet
    document.getElementById("round-info").textContent = "Phase: " + ["Pre-Flop", "Flop", "Turn", "River"][gameState.phase] + "  |  Turn: " + (players_data[gameState.turn].name)
    document.getElementById("winner-info").textContent = "Winning Hand: " + gameState.winning_hand.hand_display + "  |  Winner(s): " + players_data.filter(p => p && gameState.winning_hand.player_id.includes(p.id)).map(p => p.name).join(", ") // filters only players that exist in winning hand then maps and displays names
    // render player hands info     
    for (let i = 0; i < players_data.length; i++){
        if (players_data[i] === null) {
            //skip inactive players
            continue
        }
        
        const player = players_data[i];
        player_info = document.getElementsByClassName("player-info")[i]
        // highlight current player
        if (gameState.turn == i){
            player_info.style.backgroundColor = "lightyellow"
        } else {
            player_info.style.backgroundColor = "transparent"
        }
        // clear existing info

        while (player_info.firstElementChild) {
            player_info.removeChild(player_info.firstElementChild);
        }
        // add updated info
        const player_name = document.createElement("li")
        player_name.textContent = player.name + (player.current_information.folded ? " (Folded)" : "")
        player_info.appendChild(player_name)
        const player_chips = document.createElement("li")
        player_chips.textContent = "Chips: " + player.chips
        player_info.appendChild(player_chips)
        const player_bet = document.createElement("li")
        
        player_bet.textContent = "Current Bet: " + player.current_information.bet
        player_info.appendChild(player_bet)
        const player_handrank = document.createElement("li")
        player_handrank.textContent = "Hand Rank: " + player.current_information.hand_name
        player_handrank.style.width = "5vw"
        player_info.appendChild(player_handrank)
    }    
}

const reset_table = function(){
    const table = document.getElementById("table");
        while (table.firstElementChild) {   
                table.removeChild(table.firstElementChild);
        } 
}

const renderGameState = function(){
    if (!table_id || !gameState) {return alert("Trying to render game without necessary data")}
    document.getElementById("table").style.height = (card_spacing*(players_data.length+1)*2) + "vw"
    document.getElementById("game-info").textContent = "Pot: " + gameState.pot + " Current Bet: " + gameState.current_bet

    //start of game or no cards currently being displayed
    if (gameState.phase == 0 || document.getElementsByClassName("card").length <= 1){
        reset_table()
        //deal cards
        for (let i = 0; i < players_data.length; i++){
            if (players_data[i] === null) {
                // skip inactive seats
                continue
            }
            const player = players_data[i];
            for (let j = 0; j < player.current_information.hand.length; j++){
                deal_card(player.current_information.hand[j], card_spacing*(j+1), card_spacing*(i+1)*2);
            }
            const player_info = document.createElement("ul")
            player_info.style.position = "absolute"
            player_info.style.left = "0vw"
            player_info.style.fontSize = card_spacing/12+"vw"
            player_info.style.top = (card_spacing*(i+1)*2) + "vw"
            player_info.style.borderRadius = "10px"
            player_info.classList.add("player-info")
            document.getElementById("table").appendChild(player_info)
        }
    } 
    // render community cards
    // only renders new cards
    let k = document.getElementsByClassName("card").length - (players_data.filter(x => x !== null).length * 2);
    for (k; k < gameState.community_cards.length; k++){
        deal_card(gameState.community_cards[k], card_spacing*(k+1), 0);
    }
    updateInfo()
}

const next = function(){
    if (!gameState){
        alert("Error: No game state provided to next()")
        return
    }
    if (gameState.phase != prevPhase || (gameState.phase == 0 && gameState.turn == 0)){
        prevPhase = gameState.phase
        renderGameState()
       
    } else {
        updateInfo()
    }
}

const fetch_gamestate = function(){
    // get game state of this table
    return safeFetch("/api/tables/" + table_id.toString(), {
        method: "GET",
    }).then(res => {
        if (!res.ok){
            alert("Error fetching table: " + res.data.error)
            return null
        }
        return res["data"]
    })
}
const fetch_players = function(){
    // get players data on this table
    return safeFetch("/api/tables/" + table_id.toString() + "/players", {
        method: "GET"
    }).then(res => {
        if (!res.ok){
            alert("Error fetching players: " + res.data.error)
            return null
        }
        return res["data"]
    })
}
const update_data = async function(){
    gameState = await fetch_gamestate()
    players_data = await fetch_players()
    return
}

document.getElementById("fold").addEventListener("click", async function(){
    safeFetch("/api/tables/" + table_id.toString()+ "/fold", {
    method: "POST"})
    .then(res => {
        if (!res.ok) {
            alert ("Error folding: " + res.data.error);
            return;
        }
        update_data().then(() => next())
    })
});
document.getElementById("bet").addEventListener("click", function(){
    safeFetch("/api/tables/" + table_id.toString() + "/bet", {
    method: "POST",
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify({amount: document.getElementById("bet-amount").value})})
    .then(res => {
        if (!res.ok){
            alert(res.data.error)
            return
        } else{
            update_data().then(() => next())
        }
    })
});
document.getElementById("create-player").addEventListener("click", function(){
    safeFetch("/api/players/create_player", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({name: document.getElementById("create-player-name").value })
    }).then(res => {
        if (!res.ok){
            return alert("Error creating player: " + res.data.error)
        }
        document.getElementById("create-player-name").value = ""
        return console.log(res.data.status)
    })
})

document.getElementById("join-player").addEventListener("click", function(){
    safeFetch("/api/tables/" + table_id.toString()  + "/add_player", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({name: document.getElementById("join-player-name").value })
    }).then(async res => {
        if (!res.ok){
            return alert("Error adding player: " + res.data.error)
        }
        document.getElementById("join-player-name").value = ""
        console.log("Adding new player")
        let players_in_lobby = players_data.filter(x => x !== null).length
        await update_data()
        if (players_in_lobby == 1) {
            // 2 players now in lobby. start game
            renderGameState()
        }
        return 
    })
})



// All disconnect protection below 
function safeFetch(url, options = {}) {
    return fetch(url, options)
        .then((res) => res.text().then((text) =>{
            let data = null;
            // check that response is JSON
            try {
                data = text ? JSON.parse(text) : null;
            } catch (e) {
                // Not JSON
            }
            return {
                ok : res.ok,
                status: res.status,
                data: data
            }
        }))
        // if there is a network error and no response from server
        .catch((error) => {
            handleDisconnect(error);
            return Promise.reject(error);
        });
}


function handleDisconnect() {
    if (isDisconnected) return; // Already handling disconnect
    isDisconnected = true;

    pauseGame();
    alert("Disconnected from server. The game will pause until connection is restored.");
    let retry_attempt = 0
    const intervalId = setInterval(() => {
        safeFetch("/api/tables/"+ table_id.toString())
            .then((response) => {
                // server responds
                if (response) {
                    isDisconnected = false;
                    clearInterval(intervalId);
                    resumeGame();
                    renderGameState()
                    alert("Reconnected to server. The game will resume.");
                }})
                .catch((error) => {
                    // still disconnected - max 5 retries
                    retry_attempt += 1
                    if (retry_attempt > 5) {
                        isDisconnected = false
                        alert("Unable to reconnect to server after multiple attempts. Please refresh the page to try again.");
                        clearInterval(intervalId);
                    } else {
                        console.log("Still disconnected, retrying...(" + retry_attempt + "/5)");
                    }
                }
            )
    }, 5000); // Retry every 5 seconds
}
const pauseGame = function(){
    document.getElementById("fold").disabled = true
    document.getElementById("bet").disabled = true
    document.getElementById("winner-info").textContent = ""
    document.getElementById("round-info").textContent = "Game Paused";
}
const resumeGame = function(){
    document.getElementById("fold").disabled = false
    document.getElementById("bet").disabled = false
    document.getElementById("winner-info").textContent = "Winning Hand: " + gameState.winning_hand.hand_display + "  |  Winner(s): " + players_data.filter(p => p && gameState.winning_hand.player_id.includes(p.id)).map(p => p.name).join(", ") 
    document.getElementById("round-info").textContent = "Phase: " + ["Pre-Flop", "Flop", "Turn", "River"][gameState.phase] + "  |  Turn: " + (players_data[gameState.turn].name)
}

document.addEventListener("DOMContentLoaded", async function(){
    table_list = await getTables()
    table_id = table_id || table_list[0] // default to the first table
    await update_data()
    renderGameState()
})

// table dropdown implementation
async function dropDown(){
    let dropdown = document.getElementById("myDropdown")
    dropdown.innerHTML = ""
    table_list = await getTables()
    for (id of table_list){
        let option = document.createElement("button")
        option.id = id
        option.textContent = id
        option.addEventListener("click", async () =>{
            reset_table()
            console.log("switching to table: " + option.id)
            table_id = option.id
            await update_data()
            renderGameState()
        })
        dropdown.appendChild(option)
    }
    dropdown.classList.toggle("show")
}
window.onclick = function(event) {
  if (!event.target.matches('.dropbtn')) {
    let dropdowns = document.getElementsByClassName("dropdown-content");
    let i;
    for (i = 0; i < dropdowns.length; i++) {
      let openDropdown = dropdowns[i];
      if (openDropdown.classList.contains('show')) {
        openDropdown.classList.remove('show');
      }
    }
  }
}
