#include <iostream>
#include <string>
#include <winsock2.h>
#include <ws2tcpip.h>

#pragma comment(lib, "ws2_32.lib")

int main() {
    setlocale(LC_ALL, "RUS");

    WSADATA wsaData;
    if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0) {
        std::cerr << "WSAStartup failed" << std::endl;
        return 1;
    }

    SOCKET clientSocket = socket(AF_INET, SOCK_STREAM, 0);
    if (clientSocket == INVALID_SOCKET) {
        std::cerr << "Socket creation failed" << std::endl;
        WSACleanup();
        return 1;
    }

    sockaddr_in serverAddr;
    serverAddr.sin_family = AF_INET;
    serverAddr.sin_port = htons(40000);
    inet_pton(AF_INET, "127.0.0.1", &serverAddr.sin_addr);

    if (connect(clientSocket, (sockaddr*)&serverAddr, sizeof(serverAddr)) == SOCKET_ERROR) {
        std::cerr << "Connection failed" << std::endl;
        closesocket(clientSocket);
        WSACleanup();
        return 1;
    }

    sockaddr_in localAddr;
    int localAddrLen = sizeof(localAddr);
    getsockname(clientSocket, (sockaddr*)&localAddr, &localAddrLen);
    char localIP[INET_ADDRSTRLEN];
    inet_ntop(AF_INET, &localAddr.sin_addr, localIP, INET_ADDRSTRLEN);
    std::cout << "Client CONNECTED: " << localIP << " " << ntohs(localAddr.sin_port) << std::endl;

    std::string message = "Hello";
    send(clientSocket, message.c_str(), message.length(), 0);

    char buffer[1024];
    int bytesReceived = recv(clientSocket, buffer, sizeof(buffer) - 1, 0);
    if (bytesReceived > 0) {
        buffer[bytesReceived] = '\0';
        std::cout << "Client DATA: " << buffer << std::endl;
    }

    closesocket(clientSocket);
    std::cout << "Client CLOSE" << std::endl;

    WSACleanup();
    return 0;
}

