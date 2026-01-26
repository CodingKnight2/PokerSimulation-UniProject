
prevPhase = 0;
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
    console.log(card_val)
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

const updateInfo = function(gameState){
    //update game info
    
    document.getElementById("game-info").textContent = "Pot: " + gameState.pot + "  |  Current Bet: " + gameState.current_bet
    document.getElementById("round-info").textContent = "Phase: " + ["Pre-Flop", "Flop", "Turn", "River"][gameState.phase] + "  |  Turn: " + (gameState.players[gameState.turn].name)
    document.getElementById("winner-info").textContent = "Winning Hand: " + gameState.winning_hand.hand_display + "  |  Winner(s): " + gameState.players[gameState.winning_hand.player_index].name
    // render player hands info 
    for (let i = 0; i < gameState.players.length; i++){
        const player = gameState.players[i];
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
        player_name.textContent = player.name + (player.folded ? " (Folded)" : "")
        player_info.appendChild(player_name)
        const player_chips = document.createElement("li")
        player_chips.textContent = "Chips: " + player.chips
        player_info.appendChild(player_chips)
        const player_bet = document.createElement("li")
        
        player_bet.textContent = "Current Bet: " + player.bet
        player_info.appendChild(player_bet)
        const player_handrank = document.createElement("li")
        player_handrank.textContent = "Hand Rank: " + player.hand_name
        player_handrank.style.width = "5vw"
        player_info.appendChild(player_handrank)
    }    
}

const renderGameState = function(gameState){
    
    document.getElementById("table").style.height = (card_spacing*(gameState.players.length+1)*2) + "vw"
    document.getElementById("game-info").textContent = "Pot: " + gameState.pot + " Current Bet: " + gameState.current_bet

    if (gameState.phase == 0 || document.getElementsByClassName("card").length <= 1){
        // reset table
        const table = document.getElementById("table");
        while (table.firstElementChild) {   
                table.removeChild(table.firstElementChild);
        } 
        for (let i = 0; i < gameState.players.length; i++){
            const player = gameState.players[i];
            for (let j = 0; j < player.hand.length; j++){
                deal_card(player.hand[j], card_spacing*(j+1), card_spacing*(i+1)*2);
            }
            const player_info = document.createElement("ul")
            player_info.style.position = "absolute"
            player_info.style.left = "0vw"
            player_info.style.fontSize = card_spacing/12+"vw"
            player_info.style.top = (card_spacing*(i+1)*2) + "vw"
            player_info.style.borderRadius = "10px"
            player_info.classList.add("player-info")
            table.appendChild(player_info)

        }
    } 
    // render community cards
    // only renders new cards
    let k = document.getElementsByClassName("card").length - (gameState.players.length * 2);
    // let k = 0
    // if (gameState.phase == 2){
    //     k=3
    // } else if (gameState.phase == 3){
    //     k=4
    // }
    console.log("k is " + k)
    for (k; k < gameState.community_cards.length; k++){
        deal_card(gameState.community_cards[k], card_spacing*(k+1), 0);
    }

    updateInfo(gameState)
}

document.addEventListener("DOMContentLoaded", function(){
    safeFetch("/api/state")
        .then(res => {
            if (!res.ok) {
                alert ("Error fetching game state: " + res.status);
                return;
            }

            const gameState = res.data;
            console.log(gameState)
            renderGameState(gameState)
        })
        .catch((error) => {
            console.error("Error fetching game state:", error);
        });
})

const next = function(gameState){
    if (!gameState){
        console.error("Error: No game state provided to next()")
        return
    }
    console.log(gameState)
    if (gameState.phase != prevPhase ){
        prevPhase = gameState.phase
        renderGameState(gameState)
    } else {
        
        updateInfo(gameState)
    }
}

document.getElementById("new-player").addEventListener("click", function(){
    const player_name = document.getElementById("new-player-name").value
    safeFetch("/api/add_player", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({name: player_name})
    })
    .then(res => {
        if (res.data.error){
            alert("Error adding player: " + res.data.error);
            return
        } else if (!res.ok) {
            alert ("Error adding player: " + res.status);
            return;
        } else {
            alert(res.data.status)
        }
    })
})

document.getElementById("fold").addEventListener("click", function(){
    safeFetch("/api/fold", {
    method: "POST"})
    .then(res => {
        if (!res.ok) {
            alert ("Error folding: " + res.status);
            return;
        }

        if (res.data.message){
            // case that player wins as all others folded
            alert(res.data.message)
            setTimeout(() => {}, 1000)

            // fetch updated game state
            safeFetch("/api/state")
            .then(res => {
                if (!res.ok) {
                    alert ("Error fetching game state: " + res.status);
                    return;
                }}
            )
        }
        gameState = res.message ? gameState : res.data;
        next(gameState)
    })
});
document.getElementById("bet").addEventListener("click", function(){
    safeFetch("/api/bet", {
    method: "POST",
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify({amount: document.getElementById("bet-amount").value})})
    .then(res => {
        if (res.data.error){
            alert(res.data.error)
            return
        } else{
            let gameState = res.data;
            next(gameState)
        }
    })
});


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

isDisconnected = false;
function handleDisconnect() {
    if (isDisconnected) return; // Already handling disconnect
    isDisconnected = true;

    pauseGame();
    alert("Disconnected from server. The game will pause until connection is restored.");
    let retry_attempt = 0
    const intervalId = setInterval(() => {
        safeFetch("/api/state")
            .then((response) => {
                // server responds
                if (response) {
                    isDisconnected = false;
                    clearInterval(intervalId);
                    resumeGame();
                    renderGameState(response.data);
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
    document.getElementById("fold").disabled = true;
    document.getElementById("bet").disabled = true;
    document.getElementById("round-info").textContent = "Game Paused";
}
const resumeGame = function(){
    document.getElementById("fold").disabled = false;
    document.getElementById("bet").disabled = false;
    document.getElementById("round-info").textContent = "Phase: " + ["Pre-Flop", "Flop", "Turn", "River"][gameState.phase] + "  |  Turn: " + (gameState.players[gameState.turn].name)
}
