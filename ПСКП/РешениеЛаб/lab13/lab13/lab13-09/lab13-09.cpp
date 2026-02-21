#include <iostream>
#include <string>
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>

#pragma comment(lib, "ws2_32.lib")

std::string fromUtf8(const char* utf8str, int length) {
    int size_needed = MultiByteToWideChar(CP_UTF8, 0, utf8str, length, NULL, 0);
    wchar_t* wstr = new wchar_t[size_needed + 1];
    MultiByteToWideChar(CP_UTF8, 0, utf8str, length, wstr, size_needed);
    wstr[size_needed] = L'\0';

    size_needed = WideCharToMultiByte(CP_ACP, 0, wstr, -1, NULL, 0, NULL, NULL);
    char* ansiStr = new char[size_needed];
    WideCharToMultiByte(CP_ACP, 0, wstr, -1, ansiStr, size_needed, NULL, NULL);

    std::string result(ansiStr);
    delete[] wstr;
    delete[] ansiStr;
    return result;
}

std::string toUtf8(const std::string& str) {
    int size_needed = MultiByteToWideChar(CP_ACP, 0, str.c_str(), -1, NULL, 0);
    wchar_t* wstr = new wchar_t[size_needed];
    MultiByteToWideChar(CP_ACP, 0, str.c_str(), -1, wstr, size_needed);

    size_needed = WideCharToMultiByte(CP_UTF8, 0, wstr, -1, NULL, 0, NULL, NULL);
    char* utf8str = new char[size_needed];
    WideCharToMultiByte(CP_UTF8, 0, wstr, -1, utf8str, size_needed, NULL, NULL);

    std::string result(utf8str);
    delete[] wstr;
    delete[] utf8str;
    return result;
}

int main() {
    setlocale(LC_ALL, "RUS");

    WSADATA wsaData;
    if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0) {
        std::cerr << "WSAStartup failed" << std::endl;
        return 1;
    }

    SOCKET serverSocket = socket(AF_INET, SOCK_DGRAM, 0);
    if (serverSocket == INVALID_SOCKET) {
        std::cerr << "Socket creation failed" << std::endl;
        WSACleanup();
        return 1;
    }

    sockaddr_in serverAddr;
    serverAddr.sin_family = AF_INET;
    serverAddr.sin_addr.s_addr = INADDR_ANY;
    serverAddr.sin_port = htons(3000);

    if (bind(serverSocket, (sockaddr*)&serverAddr, sizeof(serverAddr)) == SOCKET_ERROR) {
        std::cerr << "Bind failed" << std::endl;
        closesocket(serverSocket);
        WSACleanup();
        return 1;
    }

    sockaddr_in serverInfo;
    int serverInfoLen = sizeof(serverInfo);
    getsockname(serverSocket, (sockaddr*)&serverInfo, &serverInfoLen);
    char serverIP[INET_ADDRSTRLEN];
    inet_ntop(AF_INET, &serverInfo.sin_addr, serverIP, INET_ADDRSTRLEN);
    std::cout << "Server: слушает порт " << ntohs(serverInfo.sin_port) << std::endl;
    std::cout << "Server: ip сервера " << serverIP << std::endl;
    std::cout << "Server: семейство(IP4/IP6) IPv4" << std::endl;

    char buffer[1024];
    sockaddr_in clientAddr;
    int clientAddrLen = sizeof(clientAddr);

    while (true) {
        int bytesReceived = recvfrom(serverSocket, buffer, sizeof(buffer) - 1, 0,
            (sockaddr*)&clientAddr, &clientAddrLen);
        if (bytesReceived == SOCKET_ERROR) {
            std::cerr << "Receive failed" << std::endl;
            continue;
        }

        buffer[bytesReceived] = '\0';
        char clientIP[INET_ADDRSTRLEN];
        inet_ntop(AF_INET, &clientAddr.sin_addr, clientIP, INET_ADDRSTRLEN);

        std::string receivedMessage = fromUtf8(buffer, bytesReceived);
        std::cout << "Server: от клиента получено " << receivedMessage << std::endl;
        std::cout << "Server: получено " << bytesReceived << " байтов от "
            << clientIP << ":" << ntohs(clientAddr.sin_port) << std::endl << std::endl;

        std::string echoPrefix = toUtf8("ECHO: ");
        std::string response = echoPrefix + std::string(buffer, bytesReceived);
        sendto(serverSocket, response.c_str(), response.length(), 0,
            (sockaddr*)&clientAddr, clientAddrLen);
        std::cout << "Server: данные отправлены клиенту" << std::endl;
    }

    closesocket(serverSocket);
    WSACleanup();
    return 0;
}

