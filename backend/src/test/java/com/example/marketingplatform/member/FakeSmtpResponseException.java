package com.example.marketingplatform.member;

/** Public test fixture exposing the same response-code method used by SMTP provider exceptions. */
public final class FakeSmtpResponseException extends Exception {
    private final int returnCode;

    public FakeSmtpResponseException(int returnCode) {
        this.returnCode = returnCode;
    }

    public int getReturnCode() {
        return returnCode;
    }
}
