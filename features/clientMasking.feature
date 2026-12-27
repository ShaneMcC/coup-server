Feature: What can players see in their own event streams?

  Scenario: Each player sees only their own cards when the game starts
    Given the following players are in a game:
      | name    |
      | Alice   |
      | Bob     |
      | Charlie |
    Then each client sees distinct masked player IDs and identifies itself
    And each client sees only its own starting influence and a hidden deck

  Scenario: An exchange keeps both the draws and the returns private
    Given the following players are in a game:
      | name    |
      | Alice   |
      | Bob     |
      | Charlie |
    When Alice wants to claim EXCHANGE
    And all players pass the Action
    Then only Alice sees the two cards drawn during the exchange
    When Alice wants to exchange card 0
    And Alice wants to exchange card 0
    Then only Alice sees the two cards returned during the exchange
    And Bob is the current player

  Scenario: All clients see the remaining cards once the game is over
    Given the following players are in a game:
      | name    | coins |
      | Alice   | 14    |
      | Bob     | 7     |
      | Charlie | 7     |
    When Alice wants to claim COUP on Bob
    And Bob reveals card 0
    And Bob wants to claim COUP on Charlie
    And Charlie reveals card 0
    And Charlie wants to claim COUP on Bob
    And Bob reveals card 0
    And Alice wants to claim COUP on Charlie
    And Charlie reveals card 0
    Then each client sees the remaining hands and deck after Alice wins
