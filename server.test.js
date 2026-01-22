const server = require("server.js")
const request = require("supertest")

describe("succesfully adding a new player", () => {
    test ("should return 201 (created resource) when a new player addded to the join queue", () => {
        return request (server)
            .post("/api/add_player")
            .send({name: "NewTestPlayer"})
            .expect(201)
        })
    test ("should return status message confirming player added to join queue", () => {
        return request (server)
            .post("/api/add_player")
            .send({name: "NewTestPlayer2"})
            .expect((response) => {
                expect(response.body.status).toBe("Player NewTestPlayer2 added to join queue")
            })
        })
})
describe("Rejected adding a new player", () => {
    test ("should return 400 (bad request) when no name provided", () => {
        return request (server)
            .post("/api/add_player")
            .send({})
            .expect(400)
        })
    test ("should return error message when no name provided", () => {
        return request (server)
            .post("/api/add_player")
            .send({})
            .expect((response) => {
                expect(response.body.error).toBe("Player name cannot be empty")
            })
        })
    test ("should return 400 (bad request) when name already exists in the game", () => {
        return request (server)
            .post("/api/add_player")
            .send({name: "Player 1"}) // Player 1 is currently in the game by default
            .expect(400)
    })
    test ("should return error message when name already exists in the game", () => {
        return request (server)
            .post("/api/add_player")
            .send({name: "Player 1"}) // Player 1 is currently in the game by default
            .expect((response) => {
                expect(response.body.error).toBe("Player Player 1 is already in the game")
            })
    })
})

describe("Betting functionality", () => {
    test("should return 200 (ok request) when successful bet made", () => {
        return request(server)
            .post("/api/bet")
            .send({ amount: 10 })
            .expect(200)
    })
    test("should return updated game state after successful bet", () => {
        return request(server)
            .post("/api/bet")
            .send({ amount: 10 })
            .expect((response) => {
                expect(response.body.gameState.current_bet).toBe(10)
                expect(response.body.gameState.pot).toBe(20)
            })
    })
    test("should return 400 (bad request) and error message if betting below current bet", () => {
        return request(server)
            .post("/api/bet")
            .send({ amount: -10 })
            .expect(400)
            .expect((response) => {
                expect(response.body.error).toBe("Bet amount must be at least current bet of 10") // assumes current bet is 10 from previous test
            })
    })
})

describe("Folding functionality", () => {
    test("should return 200 (ok request) when successful fold made", () => {
        return request(server)
            .post("/api/fold")
            .expect(200)
    })
    test("should return updated game state after successful fold", () => {
        return request(server)
            .post("/api/fold")
            .expect((response) => {
                expect(response.body.gameState.players[response.body.gameState.turn].folded).toBe(true)
            })
    })
})

describe("Initital game state load from server", () => {
    test("should return 200 (ok request) when fetching game state", () => {
        return request(server)
            .get("/api/game_state")
            .expect(200)
    })
    test("should return game state object with expected properties", () => {
        return request(server)
            .get("/api/game_state")
            .expect((response) => {
                expect(response.body).toHaveProperty("players")
                expect(response.body).toHaveProperty("community_cards")
                expect(response.body).toHaveProperty("pot")
                expect(response.body).toHaveProperty("current_bet")
                expect(response.body).toHaveProperty("phase")
                expect(response.body).toHaveProperty("turn")
                expect(response.body).toHaveProperty("winning_hand")
            })
    })
})