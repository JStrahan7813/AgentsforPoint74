Feature: User login at configured base URL
  As a registered user
  I want to log in from the configured base URL
  So that I can access authenticated areas of the application

  Background:
    Given the application base URL is configured
    And the user navigates to the login page from the base URL

  Scenario: Successful login with valid credentials
    Given the user has a valid username and valid password
    When the user enters valid credentials and submits the login form
    Then the user should be authenticated
    And the user should be redirected to the authenticated landing page

  Scenario: Login submission using Enter key in password field (edge case)
    Given the user has a valid username and valid password
    When the user enters valid credentials
    And the user presses Enter in the password field
    Then the login form should be submitted
    And the user should be authenticated

  Scenario: Login fails with invalid password (negative scenario)
    Given the user has a valid username and an invalid password
    When the user submits the login form
    Then the user should remain on the login page
    And an authentication error message should be displayed
    And the user should not be authenticated
