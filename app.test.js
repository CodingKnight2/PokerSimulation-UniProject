const server = require("./app.js")
const request = require("supertest")
table_id = "table_0"
test_id = ""
describe("/API/players/ requests (requests on players)", () => {
    
    
    test("should return status 200 and all player data", () =>{
        return request (server)
            .get("/api/players/list")
            .expect(200)
            .expect((res) => {
                for (id in res.body){
                    expect(res.body[id]).toHaveProperty("id")
                    expect(res.body[id]).toHaveProperty("name")
                    if (res.body[id].name == "NewTestPlayer"){
                        test_id = id // UUID needed to allow for test of deletion
                    } 
                    expect(res.body[id]).toHaveProperty("chips")
                    expect(res.body[id]).toHaveProperty("current_information")
                    expect(res.body[id]).toHaveProperty("lifetime_information")
                }
            })
    })
    test("should return status 200 and player data for one user", () =>{
        return request (server)
            .get("/api/players/get")
            .send({id: test_id})
            .expect(200)
            .expect((res) => {
                expect(res.body).toHaveProperty("id")
                expect(res.body.id).toBe(test_id)
                expect(res.body).toHaveProperty("name")
                expect(res.body).toHaveProperty("chips")
                expect(res.body).toHaveProperty("current_information")
                expect(res.body).toHaveProperty("lifetime_information")
            })
    })
    test("should return status 404 and error message", () => {
        return request (server)
            .get("/api/players/get")
            .send({})
            .expect(400)
            .expect((res) => {
                expect(res.body.error).toBe("Player id not found")
            })
    })
    test("should return status 200 and message when deleting a player from the playerbase", () => {
        return request (server)
            .post("/api/players/delete_player")
            .send({id: test_id})
            .expect(200)
            .expect('Content-Type', 'application/json; charset=utf-8')
    })
    test("should return status 200 and status message when a valid name is given to create a player", () => {
        return request (server)
            .post("/api/players/create_player")
            .send({name: "NewTestPlayer"})
            .expect(201)
            .expect('Content-Type', 'application/json; charset=utf-8')
            .expect((res) => {
                expect(res.body.status).toBe("Player created")
                expect(res.body.id).toMatch(/(.+-){4}(.+)/)
                test_id = res.body.id
            })
    })
    test("should return 400 and message when a repeated name is given", () =>{
        return request (server)
            .post("/api/players/create_player")
            .send({name: "NewTestPlayer"})
            .expect(400)
            .expect((res) => {
                expect(res.body.error).toBe("Name already taken. Please choose a different name")
            })
            .expect('Content-Type', 'application/json; charset=utf-8')
    })
    
})


describe("getting tables", () => {
    test("should return a list of table ids", () => {
        return request (server)
            .get("/api/tables/list")
            .expect(200)
            .expect('Content-Type', 'application/json; charset=utf-8')
    })
})

describe("/API/tables/:table_id requests (table-specific)", () => {
    // generate new test_id
    () => {return request(server).post("/api/players/create_player").send({name: "NewTestPlayer"}).expect((res) => {
        test_id = res.body.id
    })}

    describe("succesfully adding a new player", () => {
        test ("should return 200 and a message when a new player addded to the join queue", () => {
            return request (server)
                .post("/api/tables/" + table_id + "/add_player")
                .send({id: test_id})
                .expect(200)
                .expect((res) => {
                    expect(res.body.status).toBe("Player NewTestPlayer added to join queue")
                })
                .expect('Content-Type', 'application/json; charset=utf-8')
            })
    })

    describe("Rejected adding a new player", () => {
        test ("should return 400 and error message when no name provided", () => {
            return request (server)
                .post("/api/tables/" + table_id + "/add_player")
                .send({})
                .expect(400)
                .expect((response) => {
                    expect(response.body.error).toBe("Player id does not exist")
                })
            })
        test ("should return 400 and error message when name already exists in the game", () => {
            return request (server)
                .post("/api/tables/" + table_id + "/add_player")
                .send({id: test_id})
                .expect(400)
                .expect((response) => {
                    expect(response.body.error).toBe("Player NewTestPlayer is already in a game")
                })
        })
    })

    describe("Betting functionality", () => {
        test("should return status 200 when successful bet made", () => {
            return request(server)
                .post("/api/tables/" + table_id + "/bet")
                .send({ amount: 10 })
                .expect(200)
                .expect('Content-Type', 'application/json; charset=utf-8')
        })
        test("should return status 400 and error message if betting below current bet", () => {
            return request(server)
                .post("/api/tables/" + table_id + "/bet")
                .send({ amount: -10 })
                .expect(400)
                .expect((response) => {
                    expect(response.body.error).toBe("Bet amount must be at least current bet of 10") // assumes current bet is 10 from previous test
                })
                .expect('Content-Type', 'application/json; charset=utf-8')
        })
    })
        
    describe("Folding functionality", () => {
        test("should return status 200 when successful fold made", () => {
            return request(server)
                .post("/api/tables/" + table_id + "/fold")
                .expect(200)
                .expect('Content-Type', 'application/json; charset=utf-8')
        })
    })

    describe("Loading game information from server", () => {
        test("should return status 200 when fetching game state for this table", () => {
            return request(server)
                .get("/api/tables/" + table_id)
                .expect(200)
                .expect('Content-Type', 'application/json; charset=utf-8')
        })
        test("should return game state object with expected properties", () => {
            return request(server)
                .get("/api/tables/" + table_id)
                .expect('Content-Type', 'application/json; charset=utf-8')
                .expect((response) => {
                    expect(response.body).toHaveProperty("table")
                    expect(response.body).toHaveProperty("community_cards")
                    expect(response.body).toHaveProperty("pot")
                    expect(response.body).toHaveProperty("current_bet")
                    expect(response.body).toHaveProperty("phase")
                    expect(response.body).toHaveProperty("turn")
                    expect(response.body).toHaveProperty("winning_hand")
                })
        })
        test("should return a list of player data for players on this table", () => {
            return request(server)
                .get("/api/tables/" + table_id + "/players")
                .expect(200)
                .expect('Content-Type', 'application/json; charset=utf-8')
                .expect((response) => {
                    expect(response.body[0]).toHaveProperty("name")
                    expect(response.body[0]).toHaveProperty("name")
                    expect(response.body[0]).toHaveProperty("id")
                    expect(response.body[0]).toHaveProperty("chips")
                    expect(response.body[0]).toHaveProperty("lifetime_information")
                    expect(response.body[0]).toHaveProperty("current_information")
                    expect(response.body[0].current_information.table_id).toBe(table_id) 
                })
        })
    })

})

  