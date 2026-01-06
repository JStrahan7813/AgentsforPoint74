Feature: Cookie Acceptance Screen (PBI 68738)
  As a visitor to everway.com
  I want to make a cookie consent choice
  So that the banner respects and persists my preference

  Background:
    Given I am a new visitor with no prior consent stored

  @pbi-68738 @ui @cookie
  Scenario: Display cookie banner on first visit
    When I navigate to the home page
    Then I see the cookie acceptance screen
    And I see an "Accept" button
    And I see a "Reject" button

  @pbi-68738 @ui @cookie
  Scenario: Accepting hides the banner and persists consent
    When I navigate to the home page
    And I click the "Accept" button on the cookie acceptance screen
    Then the cookie acceptance screen disappears
    And my consent preference is stored
    And after refreshing the page I do not see the cookie acceptance screen

  @pbi-68738 @ui @cookie
  Scenario: Rejecting hides the banner and persists rejection
    When I navigate to the home page
    And I click the "Reject" button on the cookie acceptance screen
    Then the cookie acceptance screen disappears
    And my rejection preference is stored
    And after refreshing the page I do not see the cookie acceptance screen

  @pbi-68738 @ui @cookie
  Scenario: Banner does not show when a prior decision exists
    Given I have previously provided cookie consent
    When I navigate to the home page
    Then I do not see the cookie acceptance screen
