@pbi-127937 @rw-mac @technology-preview
Feature: Cognitive Lens in R&W Technology Preview version
  As a Read And Write For Mac technology preview user
  I want to discover and launch Cognitive Lens from the toolbar
  So that I can use the preview safely while the team observes telemetry and quality

  Background:
    Given Read And Write For Mac Technology Preview is installed
    And the user is signed in with technology preview entitlement
    And the build includes Cognitive Lens behind a feature flag
    And telemetry collection is enabled for preview diagnostics

  @smoke @feature-flag @negative
  Scenario: Feature flag OFF hides Cognitive Lens and blocks launch pathway
    Given the Cognitive Lens feature flag is OFF
    When the user opens the Read And Write toolbar
    Then the Cognitive Lens button is not visible in the toolbar
    And no keyboard command or menu entry can launch Cognitive Lens
    And no Cognitive Lens launch attempt is recorded

  @smoke @feature-flag
  Scenario: Feature flag ON shows Cognitive Lens in agreed toolbar position
    Given the Cognitive Lens feature flag is ON
    When the user opens the Read And Write toolbar
    Then the Cognitive Lens button is visible in the agreed toolbar position
    And the button is enabled for eligible technology preview users

  @smoke @launch @performance
  Scenario Outline: Launch from toolbar succeeds within 2 seconds on supported preview devices
    Given the Cognitive Lens feature flag is ON
    And the user is on a supported preview device "<device>"
    And Cognitive Lens is not already running
    When the user selects the Cognitive Lens toolbar button
    Then the Electron Cognitive Lens app opens successfully
    And time from button activation to ready state is at most 2 seconds

    Examples:
      | device                      |
      | Apple Silicon MacBook Pro  |
      | Intel MacBook Pro          |

  @negative @diagnostics
  Scenario: Launch failure shows non-blocking message and logs diagnostics
    Given the Cognitive Lens feature flag is ON
    And a launch dependency is unavailable
    When the user selects the Cognitive Lens toolbar button
    Then the user sees a non-blocking launch failure message
    And Read And Write remains usable without restart
    And diagnostic details are logged for troubleshooting

  @ui @design-system
  Scenario Outline: Toolbar button state styling complies with design system
    Given the Cognitive Lens feature flag is ON
    When the Cognitive Lens button is in "<state>" state
    Then the button visual treatment matches the approved design system specification

    Examples:
      | state    |
      | default  |
      | hover    |
      | focus    |
      | disabled |

  @accessibility @smoke
  Scenario: Cognitive Lens toolbar button is keyboard accessible and operable
    Given the Cognitive Lens feature flag is ON
    When the user navigates through the toolbar using keyboard only
    Then keyboard focus can reach the Cognitive Lens button
    And the control exposes an accessible name, role, and current state
    When the user activates the focused button with keyboard
    Then Cognitive Lens launches successfully

  @telemetry
  Scenario: Telemetry events are emitted for activation and mode switching
    Given the Cognitive Lens feature flag is ON
    And telemetry collection is enabled for preview diagnostics
    When the user launches Cognitive Lens successfully from the toolbar
    Then telemetry event "lens_activated" is emitted once for the launch
    When the user switches mode in Cognitive Lens
    Then telemetry event "lens_mode_switched" is emitted with mode context

  @performance
  Scenario: Activation respects agreed performance baseline
    Given the Cognitive Lens feature flag is ON
    And the performance baseline thresholds are published for activation
    When the user launches Cognitive Lens from the toolbar under baseline test conditions
    Then activation metrics remain within the agreed baseline thresholds
    And no critical performance regression is introduced

  @quality @ci
  Scenario: Quality gates are met for preview release candidate
    Given the preview release candidate build is available
    When quality checks are executed for Cognitive Lens scope
    Then core unit and component test coverage is at least 80 percent
    And all critical CI tests pass

  @release-readiness @evidence
  Scenario: Release readiness evidence is complete for technology preview
    Given the preview release candidate build is available
    When the release readiness package is reviewed
    Then feature flag configuration evidence is present
    And telemetry verification evidence is present
    And test execution results are present
    And activation performance baseline report is present
    And no evidence indicates GA rollout or non-preview entitlement changes in this scope
