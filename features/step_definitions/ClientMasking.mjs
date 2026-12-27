import { Then } from '@cucumber/cucumber'
import { strict as assert } from 'assert'

function eventsOfType(events, type) {
    return events.filter(event => event.__type === type);
}

// Use the IDs announced on this socket, independent of the generated UUIDs.
function maskedID(client, name) {
    const player = eventsOfType(client.setupEvents, 'addPlayer').find(event => event.name === name);
    assert.ok(player, `Missing addPlayer for ${name}`);
    return player.id;
}

function checkHiddenDeck(events, size) {
    assert.deepEqual(eventsOfType(events, 'setDeck').map(event => event.deck), [Array(size).fill('UNKNOWN')]);
    assert.deepEqual(eventsOfType(events, 'showDeck'), []);
    assert.deepEqual(eventsOfType(events, 'showPlayerInfluence'), []);
}

Then('each client sees distinct masked player IDs and identifies itself', function () {
    const players = Object.keys(this.game.players());
    for (const [viewer, client] of Object.entries(this.clients)) {
        const joined = eventsOfType(client.setupEvents, 'addPlayer');
        assert.deepEqual(joined.filter(event => event.self).map(event => event.name), [viewer]);
        assert.equal(new Set(joined.map(event => event.id)).size, players.length);
        for (const player of joined) {
            assert.ok(player.id && !players.includes(player.id));
        }
    }
});

Then('each client sees only its own starting influence and a hidden deck', function () {
    const [shuffle] = eventsOfType(this.setupEvents, 'setDeck');
    const players = Object.entries(this.game.players());
    for (const [viewer, client] of Object.entries(this.clients)) {
        checkHiddenDeck(client.setupEvents, shuffle.deck.length);
        const dealt = eventsOfType(client.setupEvents, 'allocateInfluence');
        assert.equal(dealt.length, 2 * players.length);
        for (const [name, player] of players) {
            const id = maskedID(client, name);
            const cards = dealt.filter(event => event.player === id).map(event => event.influence);
            assert.deepEqual(cards, viewer === name ? player.influence : ['UNKNOWN', 'UNKNOWN']);
        }
    }
});

Then(/^only (\S+) sees the two cards (drawn|returned) during the exchange$/, function (player, direction) {
    const drawing = direction === 'drawn';
    const type = drawing ? 'allocateInfluence' : 'returnInfluenceToDeck';
    const cards = drawing
        ? this.game.players()[player].influence.slice(2)
        : eventsOfType(this.game.collectEvents(), type).map(event => event.influence);
    assert.equal(cards.length, 2);
    for (const [viewer, client] of Object.entries(this.clients)) {
        const events = client.socket.clientEmitter.collect();
        const id = maskedID(client, player);
        const moves = eventsOfType(events, type);
        assert.deepEqual(moves.map(event => event.player), [id, id]);
        assert.deepEqual(moves.map(event => event.influence), viewer === player ? cards : ['UNKNOWN', 'UNKNOWN']);
        if (!drawing) {
            checkHiddenDeck(events, this.game.getGameDeck().length);
        }
    }
});

Then('each client sees the remaining hands and deck after {word} wins', function (winner) {
    const players = Object.entries(this.game.players());
    for (const client of Object.values(this.clients)) {
        const events = client.socket.clientEmitter.collect();
        const end = events.findIndex(event => event.__type === 'gameOver');
        assert.ok(end >= 0);
        assert.equal(events[end].winner, maskedID(client, winner));
        const reveals = eventsOfType(events, 'showPlayerInfluence');
        assert.equal(reveals.length, players.length);
        for (const [name, player] of players) {
            const id = maskedID(client, name);
            const hand = reveals.find(event => event.player === id);
            assert.ok(events.indexOf(hand) > end, `Expected ${name}'s hand after gameOver`);
            assert.deepEqual(hand.influence, player.influence);
        }
        const decks = eventsOfType(events, 'showDeck');
        assert.equal(decks.length, 1);
        assert.ok(events.indexOf(decks[0]) > end);
        assert.deepEqual(decks[0].deck, this.game.getGameDeck());
    }
});
