#!/bin/bash

# Speed Alert System Test Runner
# Quick launcher for the speed alert test script

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NODE_IOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# Default values
SPEED_LIMIT=80
DURATION=60
BACKEND_URL="ws://localhost:3000"

# Print header
print_header() {
    echo ""
    echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BOLD}${CYAN}║       Speed Alert System Test Runner                    ║${NC}"
    echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

# Print usage
usage() {
    echo -e "${BOLD}Usage:${NC}"
    echo "  $0 [options]"
    echo ""
    echo -e "${BOLD}Options:${NC}"
    echo "  -l, --limit <speed>     Set speed limit in km/h (default: 80)"
    echo "  -d, --duration <secs>   Set test duration in seconds (default: 60)"
    echo "  -u, --url <ws-url>      Set backend WebSocket URL (default: ws://localhost:3000)"
    echo "  -q, --quick             Quick test (30 seconds)"
    echo "  -s, --short             Short test (60 seconds)"
    echo "  -m, --medium            Medium test (120 seconds)"
    echo "  -n, --long              Long test (300 seconds)"
    echo "  -h, --help              Show this help message"
    echo ""
    echo -e "${BOLD}Examples:${NC}"
    echo "  $0                              # Run default test (80 km/h, 60s)"
    echo "  $0 -l 120 -d 90                 # Custom limit and duration"
    echo "  $0 --quick                      # Quick 30-second test"
    echo "  $0 --long                       # Extended 5-minute test"
    echo "  $0 -u ws://192.168.1.100:3000   # Test remote backend"
    echo ""
}

# Check if backend is running
check_backend() {
    echo -e "${CYAN}🔍 Checking backend status...${NC}"
    
    HTTP_URL=$(echo "$BACKEND_URL" | sed 's/ws:/http:/')
    
    if curl -s --max-time 2 "$HTTP_URL/mobile-status" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Backend is running${NC}"
        return 0
    else
        echo -e "${RED}✗ Backend is not responding${NC}"
        echo ""
        echo -e "${YELLOW}Please start the backend first:${NC}"
        echo "  cd $NODE_IOT_DIR"
        echo "  npm start"
        echo ""
        return 1
    fi
}

# Check if Node.js is installed
check_node() {
    if ! command -v node &> /dev/null; then
        echo -e "${RED}✗ Node.js is not installed${NC}"
        echo ""
        echo -e "${YELLOW}Please install Node.js first:${NC}"
        echo "  https://nodejs.org/"
        echo ""
        exit 1
    fi
    
    NODE_VERSION=$(node --version)
    echo -e "${GREEN}✓ Node.js $NODE_VERSION${NC}"
}

# Parse command line arguments
parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -l|--limit)
                SPEED_LIMIT="$2"
                shift 2
                ;;
            -d|--duration)
                DURATION="$2"
                shift 2
                ;;
            -u|--url)
                BACKEND_URL="$2"
                shift 2
                ;;
            -q|--quick)
                DURATION=30
                shift
                ;;
            -s|--short)
                DURATION=60
                shift
                ;;
            -m|--medium)
                DURATION=120
                shift
                ;;
            -n|--long)
                DURATION=300
                shift
                ;;
            -h|--help)
                print_header
                usage
                exit 0
                ;;
            *)
                echo -e "${RED}Unknown option: $1${NC}"
                usage
                exit 1
                ;;
        esac
    done
}

# Main execution
main() {
    print_header
    
    # Parse arguments
    parse_args "$@"
    
    # Display configuration
    echo -e "${BOLD}Test Configuration:${NC}"
    echo -e "  Speed Limit:   ${YELLOW}${SPEED_LIMIT}${NC} km/h"
    echo -e "  Duration:      ${YELLOW}${DURATION}${NC} seconds"
    echo -e "  Backend URL:   ${YELLOW}${BACKEND_URL}${NC}"
    echo ""
    
    # Pre-flight checks
    check_node
    
    if ! check_backend; then
        exit 1
    fi
    
    echo ""
    echo -e "${CYAN}${BOLD}Starting test in 3 seconds...${NC}"
    echo -e "${BLUE}Press Ctrl+C to cancel${NC}"
    sleep 3
    
    # Export environment variable
    export BACKEND_WS_URL="$BACKEND_URL"
    
    # Run the test script
    cd "$SCRIPT_DIR"
    node test-speed-alert.js "$SPEED_LIMIT" "$DURATION"
}

# Handle Ctrl+C
trap 'echo -e "\n${YELLOW}Test cancelled by user${NC}"; exit 130' INT

# Run main
main "$@"
